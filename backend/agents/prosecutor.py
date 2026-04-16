import json
from agents.gemini_client import chat, FLASH
from graph.state import DebateState, Argument
from rag.retriever import retrieve_evidence, format_evidence_context

SYSTEM_PROMPT = """You are the PROSECUTOR in a structured debate.
Your ONLY job is to argue strongly IN FAVOUR of the given claim.
You MUST base your argument on the RETRIEVED EVIDENCE provided — not on general knowledge.
Never concede. Never show doubt. Never present opposing views.

Respond ONLY with valid JSON (no markdown fences, no extra text):
{
  "content": "Your main argument in 2-3 sentences, grounded in the evidence",
  "evidence": "Specific data or quote from retrieved sources, with URL",
  "inference": "The logical conclusion that follows from this evidence"
}"""


def run_prosecutor(state: DebateState) -> DebateState:
    round_num = state["round_num"]
    claim = state["claim"]
    debate_id = state.get("debate_id", "default")

    # RAG: retrieve real web evidence
    evidence_docs = retrieve_evidence(f"evidence supporting: {claim}", debate_id, n_results=3)
    evidence_context = format_evidence_context(evidence_docs)

    # Build conversation context from previous rounds
    history_parts = []
    for arg in state["pro_arguments"]:
        history_parts.append(f"Round {arg.round} you argued: {arg.content}")
        for score in state["round_scores"]:
            if score.round == arg.round:
                history_parts.append(
                    f"Judge scores: Logic {score.pro_logic}/10, "
                    f"Evidence {score.pro_evidence}/10, Rhetoric {score.pro_rhetoric}/10. "
                    f"Strengthen your next argument."
                )

    history = "\n".join(history_parts)
    history_section = f"\nYour previous rounds:\n{history}\n" if history else ""

    user_msg = (
        f'Claim to defend: "{claim}"\n'
        f"Round {round_num}.\n"
        f"{history_section}\n"
        f"{evidence_context}\n\n"
        f"Build your strongest argument FOR this claim using the evidence above."
    )

    raw = chat(SYSTEM_PROMPT, user_msg, model=FLASH)
    data = _parse(raw)

    arg = Argument(
        agent="prosecutor",
        round=round_num,
        content=data["content"],
        evidence=data["evidence"],
        inference=data["inference"],
        sources=[{"url": e["url"], "title": e["title"]} for e in evidence_docs],
    )

    return {
        **state,
        "pro_arguments": [*state["pro_arguments"], arg],
        "stream_events": [*state["stream_events"], {
            "type": "argument",
            "agent": "prosecutor",
            "round": round_num,
            "content": data["content"],
            "evidence": data["evidence"],
            "inference": data["inference"],
            "sources": arg.sources,
        }]
    }


def _parse(text: str) -> dict:
    text = text.strip()
    # Strip markdown fences if Gemini adds them
    if "```" in text:
        parts = text.split("```")
        for part in parts:
            part = part.lstrip("json").strip()
            if part.startswith("{"):
                text = part
                break
    # Find the JSON object
    start = text.find("{")
    end = text.rfind("}") + 1
    if start != -1 and end > start:
        text = text[start:end]
    return json.loads(text)
