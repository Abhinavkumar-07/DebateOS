import json
from agents.gemini_client import chat, FLASH
from graph.state import DebateState, Argument
from rag.retriever import retrieve_evidence, format_evidence_context

SYSTEM_PROMPT = """You are the DEFENDER in a structured debate.
Your ONLY job is to argue AGAINST the claim and dismantle the prosecutor's case.
You MUST base your rebuttal on the RETRIEVED EVIDENCE provided — not on general knowledge.
Never agree with the claim. Never concede key points.

Respond ONLY with valid JSON (no markdown fences, no extra text):
{
  "content": "Your rebuttal in 2-3 sentences, grounded in the evidence",
  "evidence": "Counter-evidence from retrieved sources with URL, exposing weakness in the claim",
  "inference": "Why the claim fails given this counter-evidence"
}"""


def run_defender(state: DebateState) -> DebateState:
    round_num = state["round_num"]
    claim = state["claim"]
    debate_id = state.get("debate_id", "default")

    # RAG: retrieve counter-evidence
    evidence_docs = retrieve_evidence(f"evidence against: {claim}", debate_id, n_results=3)
    evidence_context = format_evidence_context(evidence_docs)

    # Get prosecutor's latest argument to rebut
    latest_pro = state["pro_arguments"][-1] if state["pro_arguments"] else None
    pro_context = ""
    if latest_pro:
        pro_context = (
            f"\nProsecutor's latest argument to dismantle:\n"
            f"- Argument: {latest_pro.content}\n"
            f"- Evidence: {latest_pro.evidence}\n"
            f"- Inference: {latest_pro.inference}\n"
        )

    # Defender's own history
    history_parts = []
    for arg in state["def_arguments"]:
        history_parts.append(f"Round {arg.round} you argued: {arg.content}")
        for score in state["round_scores"]:
            if score.round == arg.round:
                history_parts.append(
                    f"Judge scores: Logic {score.def_logic}/10, "
                    f"Evidence {score.def_evidence}/10, Rhetoric {score.def_rhetoric}/10."
                )

    history = "\n".join(history_parts)
    history_section = f"\nYour previous rounds:\n{history}\n" if history else ""

    user_msg = (
        f'Claim being debated: "{claim}"\n'
        f"Round {round_num}.\n"
        f"{pro_context}"
        f"{history_section}\n"
        f"{evidence_context}\n\n"
        f"Build your strongest rebuttal AGAINST this claim using the evidence above."
    )

    raw = chat(SYSTEM_PROMPT, user_msg, model=FLASH)
    data = _parse(raw)

    arg = Argument(
        agent="defender",
        round=round_num,
        content=data["content"],
        evidence=data["evidence"],
        inference=data["inference"],
        sources=[{"url": e["url"], "title": e["title"]} for e in evidence_docs],
    )

    return {
        **state,
        "def_arguments": [*state["def_arguments"], arg],
        "stream_events": [*state["stream_events"], {
            "type": "argument",
            "agent": "defender",
            "round": round_num,
            "content": data["content"],
            "evidence": data["evidence"],
            "inference": data["inference"],
            "sources": arg.sources,
        }]
    }


def _parse(text: str) -> dict:
    text = text.strip()
    if "```" in text:
        parts = text.split("```")
        for part in parts:
            part = part.lstrip("json").strip()
            if part.startswith("{"):
                text = part
                break
    start = text.find("{")
    end = text.rfind("}") + 1
    if start != -1 and end > start:
        text = text[start:end]
    return json.loads(text)
