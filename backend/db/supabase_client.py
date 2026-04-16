"""
Database layer — Supabase (Postgres) for debate persistence.
Handles: save debate, fetch history, user stats, trending claims.
"""
import os
import json
from typing import Optional, List
from supabase import create_client, Client

_client: Optional[Client] = None


def get_db() -> Client:
    global _client
    if _client is None:
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_SERVICE_KEY")
        if not url or not key:
            raise EnvironmentError("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set")
        _client = create_client(url, key)
    return _client


# ─── Debates ──────────────────────────────────────────────────────────────────

def save_debate(state: dict) -> Optional[str]:
    """Persist a completed debate. Returns the debate_id."""
    try:
        db = get_db()
        record = {
            "id": state["debate_id"],
            "claim": state["claim"],
            "user_id": state.get("user_id"),
            "max_rounds": state["max_rounds"],
            "pro_total": state["pro_total"],
            "def_total": state["def_total"],
            "verdict": state.get("verdict"),
            "confidence": state.get("confidence"),
            "verdict_reasoning": state.get("verdict_reasoning"),
            "pro_arguments": json.dumps([
                {"round": a.round, "content": a.content, "evidence": a.evidence,
                 "inference": a.inference, "sources": a.sources}
                for a in state["pro_arguments"]
            ]),
            "def_arguments": json.dumps([
                {"round": a.round, "content": a.content, "evidence": a.evidence,
                 "inference": a.inference, "sources": a.sources}
                for a in state["def_arguments"]
            ]),
            "fallacy_alerts": json.dumps([
                {"agent": f.agent, "round": f.round, "fallacy_type": f.fallacy_type,
                 "severity": f.severity, "quote": f.quote, "explanation": f.explanation}
                for f in state["fallacy_alerts"]
            ]),
            "round_scores": json.dumps([
                {"round": s.round, "pro_logic": s.pro_logic, "pro_evidence": s.pro_evidence,
                 "pro_rhetoric": s.pro_rhetoric, "def_logic": s.def_logic,
                 "def_evidence": s.def_evidence, "def_rhetoric": s.def_rhetoric,
                 "round_winner": s.round_winner, "reasoning": s.reasoning}
                for s in state["round_scores"]
            ]),
        }
        db.table("debates").upsert(record).execute()
        return state["debate_id"]
    except Exception as e:
        print(f"[DB] save_debate failed: {e}")
        return None


def get_debate(debate_id: str) -> Optional[dict]:
    """Fetch a single debate by ID."""
    try:
        db = get_db()
        result = db.table("debates").select("*").eq("id", debate_id).single().execute()
        return result.data
    except Exception as e:
        print(f"[DB] get_debate failed: {e}")
        return None


def get_user_debates(user_id: str, limit: int = 20) -> List[dict]:
    """Fetch debate history for a user."""
    try:
        db = get_db()
        result = (
            db.table("debates")
            .select("id, claim, verdict, confidence, pro_total, def_total, created_at")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return result.data or []
    except Exception as e:
        print(f"[DB] get_user_debates failed: {e}")
        return []


def get_trending_claims(limit: int = 10) -> List[dict]:
    """Return most-debated claims this week."""
    try:
        db = get_db()
        result = (
            db.table("debates")
            .select("claim, verdict, count")
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )
        # Count claims
        counts = {}
        for row in (result.data or []):
            claim = row["claim"]
            counts[claim] = counts.get(claim, 0) + 1

        sorted_claims = sorted(counts.items(), key=lambda x: x[1], reverse=True)
        return [{"claim": c, "count": n} for c, n in sorted_claims[:limit]]
    except Exception as e:
        print(f"[DB] get_trending failed: {e}")
        return []


def get_fallacy_stats() -> dict:
    """Global fallacy leaderboard across all debates."""
    try:
        db = get_db()
        result = db.table("debates").select("fallacy_alerts").execute()
        counts = {}
        for row in (result.data or []):
            alerts = json.loads(row.get("fallacy_alerts", "[]"))
            for alert in alerts:
                ft = alert.get("fallacy_type", "unknown")
                counts[ft] = counts.get(ft, 0) + 1
        return dict(sorted(counts.items(), key=lambda x: x[1], reverse=True))
    except Exception as e:
        print(f"[DB] get_fallacy_stats failed: {e}")
        return {}
