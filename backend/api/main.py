import json
import uuid
import asyncio
import os
from dotenv import load_dotenv
load_dotenv(override=True)

from fastapi import FastAPI, HTTPException, Query, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from typing import Optional, List
from pydantic import BaseModel

from agents.gemini_client import chat as gemini_chat

from graph.debate_graph import stream_debate
from db.supabase_client import (
    save_debate, get_debate, get_user_debates,
    get_trending_claims, get_fallacy_stats, get_db
)

app = FastAPI(title="DebateOS API", version="2.0.0")

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
    os.getenv("FRONTEND_URL", "https://debateos.vercel.app"),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Auth helpers ─────────────────────────────────────────────────────────────

async def resolve_user(token: Optional[str] = None) -> Optional[dict]:
    """Resolve a Supabase JWT to a user dict. Returns None if invalid/missing."""
    if not token:
        return None
    try:
        db = get_db()
        result = db.auth.get_user(token)
        return {"id": str(result.user.id), "email": result.user.email}
    except Exception:
        return None


def check_rate_limit(user_id: str, daily_limit: int = 5) -> bool:
    """Returns True if user is within their daily limit."""
    try:
        db = get_db()
        result = db.rpc("check_rate_limit", {
            "p_user_id": user_id,
            "p_limit": daily_limit
        }).execute()
        return bool(result.data)
    except Exception:
        return True  # fail open on DB errors


# ─── Core debate stream ────────────────────────────────────────────────────────

@app.get("/debate/stream")
async def debate_stream(
    claim: str = Query(..., min_length=3, max_length=500),
    max_rounds: int = Query(default=3, ge=1, le=5),
    token: Optional[str] = Query(default=None),
    pdf_debate_id: Optional[str] = Query(default=None),
):
    """
    SSE endpoint. Token passed as query param (EventSource limitation).
    Events: connected | argument | fallacy_alert | round_score | verdict | done | error
    """
    user = await resolve_user(token)
    debate_id = str(uuid.uuid4())

    # Rate limit authenticated users (guests get unlimited for now)
    # Set DAILY_DEBATE_LIMIT=0 to disable (local dev), or any positive number to enforce
    daily_limit = int(os.getenv("DAILY_DEBATE_LIMIT", "0"))
    if daily_limit > 0 and user and not check_rate_limit(user["id"], daily_limit):
        raise HTTPException(
            status_code=429,
            detail=f"You've reached your {daily_limit} debates/day limit. Try again tomorrow!"
        )

    async def event_generator():
        yield f"data: {json.dumps({'type': 'connected', 'claim': claim, 'debate_id': debate_id})}\n\n"

        final_state = None
        try:
            async for event in stream_debate(
                claim=claim,
                max_rounds=max_rounds,
                debate_id=debate_id,
                user_id=user["id"] if user else None,
                pdf_debate_id=pdf_debate_id,
            ):
                yield f"data: {json.dumps(event, default=str)}\n\n"
                await asyncio.sleep(0)
                if event.get("type") == "verdict":
                    final_state = event

        except Exception as e:
            print(f"[debate] Error in stream: {e}")
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

        yield f"data: {json.dumps({'type': 'done', 'debate_id': debate_id})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# ─── PDF upload for RAG ────────────────────────────────────────────────────────

@app.post("/debate/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Upload a PDF. Its content is chunked and stored in a temporary
    vector collection. Returns a debate_id to use with /debate/stream.
    """
    import tempfile
    from pypdf import PdfReader
    from rag.vectorstore import get_collection
    from rag.embedder import embed_text
    import hashlib

    debate_id = str(uuid.uuid4())

    # Read PDF
    contents = await file.read()
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(contents)
        tmp_path = tmp.name

    try:
        reader = PdfReader(tmp_path)
        full_text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read PDF: {e}")
    finally:
        os.unlink(tmp_path)

    if not full_text.strip():
        raise HTTPException(status_code=400, detail="PDF appears to be empty or scanned.")

    # Chunk text (~500 chars with overlap)
    chunk_size, overlap = 500, 100
    chunks = []
    start = 0
    while start < len(full_text):
        chunks.append(full_text[start:start + chunk_size])
        start += chunk_size - overlap

    # Store in vector collection for this debate
    collection = get_collection(debate_id)
    for i, chunk in enumerate(chunks[:100]):  # max 100 chunks
        doc_id = hashlib.md5(f"{debate_id}_{i}".encode()).hexdigest()
        embedding = embed_text(chunk)
        try:
            collection.add(
                ids=[doc_id],
                embeddings=[embedding],
                documents=[chunk],
                metadatas=[{"source": file.filename, "chunk": i}],
            )
        except Exception:
            pass

    return {
        "debate_id": debate_id,
        "filename": file.filename,
        "chunks_stored": len(chunks),
        "message": "PDF indexed. Use this debate_id when starting your debate.",
    }


# ─── Debate fetch ──────────────────────────────────────────────────────────────

@app.get("/debate/{debate_id}")
async def get_debate_endpoint(debate_id: str):
    debate = get_debate(debate_id)
    if not debate:
        raise HTTPException(status_code=404, detail="Debate not found")
    return debate


# ─── User endpoints ────────────────────────────────────────────────────────────

@app.get("/user/debates")
async def user_debates(token: Optional[str] = Query(default=None)):
    user = await resolve_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Login required")
    return get_user_debates(user["id"])


@app.get("/user/me")
async def get_me(token: Optional[str] = Query(default=None)):
    user = await resolve_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Login required")
    debates = get_user_debates(user["id"], limit=1000)
    return {
        "user": user,
        "total_debates": len(debates),
        "pro_wins": sum(1 for d in debates if d.get("verdict") == "prosecutor"),
        "def_wins": sum(1 for d in debates if d.get("verdict") == "defender"),
        "draws": sum(1 for d in debates if d.get("verdict") == "tie"),
    }


# ─── Public endpoints ──────────────────────────────────────────────────────────

@app.get("/trending")
async def trending():
    return get_trending_claims(limit=10)


@app.get("/stats/fallacies")
async def fallacy_stats():
    return get_fallacy_stats()


@app.get("/health")
async def health():
    return {"status": "ok", "service": "DebateOS", "version": "2.0.0"}


# ─── Debate of the Day ────────────────────────────────────────────────────────

@app.get("/debate-of-day")
async def get_debate_of_day():
    """Return today's debate claim with live win stats."""
    try:
        from datetime import date
        db = get_db()
        today = date.today().isoformat()
        result = db.table("debate_of_day").select("*").eq("date", today).execute()
        if result.data:
            return result.data[0]
        # If no claim for today, trigger generation inline
        try:
            import asyncio
            from jobs.daily_debate import run as generate_dotd
            asyncio.create_task(generate_dotd())
        except Exception:
            pass
        # Return a good fallback
        return {
            "date": today,
            "claim": "Artificial intelligence will do more good than harm to humanity",
            "category": "technology",
            "difficulty": "intermediate",
            "why_interesting": "The defining question of our era — with evidence on both sides.",
            "pro_wins": 0, "def_wins": 0, "draws": 0, "total_debates": 0,
        }
    except Exception as e:
        print(f"[DOTD] Error: {e}")
        return {"claim": "AI will do more good than harm", "pro_wins": 0, "def_wins": 0, "draws": 0, "total_debates": 0}


@app.post("/debate-of-day/vote")
async def vote_debate_of_day(verdict: str = Query(...), token: Optional[str] = Query(None)):
    """Called when a user finishes today's Debate of the Day."""
    from datetime import date
    try:
        db = get_db()
        db.rpc("update_dotd_stats", {"p_date": date.today().isoformat(), "p_verdict": verdict}).execute()
        return {"ok": True}
    except Exception as e:
        print(f"[DOTD vote] Error: {e}")
        return {"ok": False}


# ─── Critical Thinking Score ──────────────────────────────────────────────────

@app.get("/user/score")
async def get_user_score(token: Optional[str] = Query(default=None)):
    """Return user's critical thinking score and stats."""
    user = await resolve_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Login required")
    try:
        db = get_db()
        result = db.table("user_scores").select("*").eq("user_id", user["id"]).execute()
        if result.data:
            return result.data[0]
        # New user — return defaults
        return {
            "critical_score": 500, "total_debates": 0, "streak": 0,
            "avg_logic": 0, "avg_evidence": 0, "avg_rhetoric": 0,
            "fallacies_made": 0, "wins_vs_ai": 0, "losses_vs_ai": 0,
            "longest_streak": 0,
        }
    except Exception as e:
        print(f"[score] Error: {e}")
        return {"critical_score": 500, "total_debates": 0, "streak": 0}


@app.post("/user/score/update")
async def update_score(
    logic: int = Query(...), evidence: int = Query(...),
    rhetoric: int = Query(...), fallacies: int = Query(default=0),
    won: bool = Query(default=False),
    token: Optional[str] = Query(default=None),
):
    """Update user score after a Human vs AI debate."""
    user = await resolve_user(token)
    if not user:
        return {"ok": False}
    try:
        db = get_db()
        result = db.rpc("update_user_score", {
            "p_user_id": user["id"], "p_logic": logic, "p_evidence": evidence,
            "p_rhetoric": rhetoric, "p_fallacies": fallacies, "p_won": won,
        }).execute()
        return {"ok": True, "new_score": result.data}
    except Exception as e:
        print(f"[score update] Error: {e}")
        return {"ok": False}


@app.get("/leaderboard/scores")
async def score_leaderboard():
    """Top 20 users by critical thinking score — public."""
    try:
        db = get_db()
        result = (
            db.table("user_scores")
            .select("user_id, critical_score, total_debates, wins_vs_ai, streak, avg_logic, avg_evidence, avg_rhetoric")
            .order("critical_score", desc=True)
            .limit(20)
            .execute()
        )
        return result.data or []
    except Exception as e:
        print(f"[leaderboard] Error: {e}")
        return []


# ─── Human vs AI mode ────────────────────────────────────────────────────────

class HvAIChatMessage(BaseModel):
    role: str   # "user" | "assistant"
    content: str

class HvAIChatRequest(BaseModel):
    claim: str
    userSide: str          # "pro" | "def"
    history: List[HvAIChatMessage]
    userArg: str

class HvAIJudgeRequest(BaseModel):
    claim: str
    userArg: str
    aiArg: str


@app.get("/human-vs-ai/test")
async def human_vs_ai_test():
    """Quick health check for the HvAI endpoints."""
    try:
        result = gemini_chat(
            system_prompt="You are a test assistant.",
            user_message="Say the word OK and nothing else."
        )
        return {"status": "ok", "gemini": result}
    except Exception as e:
        import traceback
        return {"status": "error", "error": str(e), "trace": traceback.format_exc()}


@app.post("/human-vs-ai/chat")
async def human_vs_ai_chat(body: HvAIChatRequest):
    """Generate the AI's counter-argument for Human vs AI mode."""
    import traceback
    ai_side = "DEFENDER (AGAINST)" if body.userSide == "pro" else "PROSECUTOR (FOR)"
    system_prompt = (
        f'You are debating the {ai_side} side of this claim: "{body.claim}". '
        "Argue strongly. Be specific. Use evidence. Keep arguments to 3 sentences max. "
        "Respond ONLY with your argument — no labels, no preamble, no JSON, just the argument text."
    )

    # Build conversation context as a single user message
    history_text = ""
    for msg in body.history:
        role_label = "Human" if msg.role == "user" else "AI"
        history_text += f"{role_label}: {msg.content}\n"
    history_text += f"Human: {body.userArg}"

    try:
        text = gemini_chat(system_prompt=system_prompt, user_message=history_text)
        return {"text": text}
    except Exception as e:
        tb = traceback.format_exc()
        print(f"[HvAI chat] Error: {e}\n{tb}")
        raise HTTPException(status_code=500, detail=f"{str(e)}")


@app.post("/human-vs-ai/judge")
async def human_vs_ai_judge(body: HvAIJudgeRequest):
    """Judge a single round of Human vs AI debate."""
    import re
    system_prompt = (
        "You are a strict, impartial debate judge. "
        "Score each argument out of 10 based on logic, evidence, and rhetoric. "
        'Reply ONLY as valid JSON with no markdown: {"user_score": N, "ai_score": N, "reasoning": "one sentence"}'
    )
    user_message = (
        f'Claim: "{body.claim}"\n\n'
        f"Human argued: {body.userArg}\n\n"
        f"AI argued: {body.aiArg}"
    )

    try:
        text = gemini_chat(system_prompt=system_prompt, user_message=user_message)
        # Strip markdown code fences if present
        text = re.sub(r'```[a-z]*\n?', '', text).strip()
        match = re.search(r'\{.*\}', text, re.DOTALL)
        parsed = json.loads(match.group(0)) if match else {}
        return {
            "user": int(parsed.get("user_score", 5)),
            "ai": int(parsed.get("ai_score", 5)),
            "reasoning": parsed.get("reasoning", "Round scored."),
        }
    except Exception as e:
        print(f"[HvAI judge] Error: {e}")
        return {"user": 5, "ai": 5, "reasoning": "Round scored."}
