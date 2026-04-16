import json
from agents.gemini_client import chat, PRO, FLASH
from graph.state import DebateState, RoundScore

SYSTEM_PROMPT = """You are the JUDGE in a structured debate. You are completely impartial.
Score both sides on three dimensions (0-10 each):
- Logic: Is the reasoning valid and coherent?
- Evidence: Is the evidence specific, credible, and relevant?
- Rhetoric: Is the argument clear, persuasive, and well-structured?

Deduct 1-2 points if a fallacy was detected for that agent this round.

Respond ONLY with valid JSON (no markdown, no extra text):
{
  "pro_logic": 0-10,
  "pro_evidence": 0-10,
  "pro_rhetoric": 0-10,
  "def_logic": 0-10,
  "def_evidence": 0-10,
  "def_rhetoric": 0-10,
  "round_winner": "prosecutor" or "defender" or "tie",
  "reasoning": "One sentence explaining your round decision"
}"""

VERDICT_PROMPT = """The debate is over. Give a final verdict in 2 sentences explaining
why the winner won, referencing the quality of their evidence and reasoning.
Be specific — mention the strongest argument or the most impactful fallacy caught."""


def run_judge(state: DebateState) -> DebateState:
    round_num = state["round_num"]
    latest_pro = state["pro_arguments"][-1] if state["pro_arguments"] else None
    latest_def = state["def_arguments"][-1] if state["def_arguments"] else None

    if not latest_pro or not latest_def:
        return state

    # Collect fallacies this round
    round_fallacies = [f for f in state["fallacy_alerts"] if f.round == round_num]
    fallacy_section = ""
    if round_fallacies:
        fallacy_section = "\n\nFallacies detected this round (deduct points accordingly):\n"
        for f in round_fallacies:
            fallacy_section += f"- {f.agent.upper()}: {f.fallacy_type} (severity: {f.severity}) — \"{f.quote}\"\n"

    prompt = (
        f'Claim: "{state["claim"]}"\n\n'
        f"PROSECUTOR argued:\n"
        f"- Argument: {latest_pro.content}\n"
        f"- Evidence: {latest_pro.evidence}\n"
        f"- Inference: {latest_pro.inference}\n\n"
        f"DEFENDER argued:\n"
        f"- Argument: {latest_def.content}\n"
        f"- Evidence: {latest_def.evidence}\n"
        f"- Inference: {latest_def.inference}\n"
        f"{fallacy_section}\n"
        f"Score both sides and determine the round winner."
    )

    raw = chat(SYSTEM_PROMPT, prompt, model=FLASH)
    data = _parse(raw)

    score = RoundScore(
        round=round_num,
        pro_logic=data["pro_logic"],
        pro_evidence=data["pro_evidence"],
        pro_rhetoric=data["pro_rhetoric"],
        def_logic=data["def_logic"],
        def_evidence=data["def_evidence"],
        def_rhetoric=data["def_rhetoric"],
        round_winner=data["round_winner"],
        reasoning=data["reasoning"],
    )

    new_pro_total = state["pro_total"] + data["pro_logic"] + data["pro_evidence"] + data["pro_rhetoric"]
    new_def_total = state["def_total"] + data["def_logic"] + data["def_evidence"] + data["def_rhetoric"]
    new_round = round_num + 1

    verdict = None
    confidence = None
    verdict_reasoning = None
    new_events = [*state["stream_events"], {
        "type": "round_score",
        "round": round_num,
        **data,
        "pro_total": new_pro_total,
        "def_total": new_def_total,
    }]

    if new_round > state["max_rounds"]:
        if new_pro_total > new_def_total:
            verdict = "prosecutor"
        elif new_def_total > new_pro_total:
            verdict = "defender"
        else:
            verdict = "tie"

        total = new_pro_total + new_def_total
        confidence = round((max(new_pro_total, new_def_total) / total) * 100) if total > 0 else 50

        verdict_reasoning = _get_verdict_reasoning(state, verdict, new_pro_total, new_def_total)

        new_events.append({
            "type": "verdict",
            "winner": verdict,
            "confidence": confidence,
            "pro_total": new_pro_total,
            "def_total": new_def_total,
            "reasoning": verdict_reasoning,
            "total_fallacies_pro": len([f for f in state["fallacy_alerts"] if f.agent == "prosecutor"]),
            "total_fallacies_def": len([f for f in state["fallacy_alerts"] if f.agent == "defender"]),
        })

    return {
        **state,
        "round_scores": [*state["round_scores"], score],
        "pro_total": new_pro_total,
        "def_total": new_def_total,
        "round_num": new_round,
        "verdict": verdict,
        "confidence": confidence,
        "verdict_reasoning": verdict_reasoning,
        "stream_events": new_events,
    }


def _get_verdict_reasoning(state: DebateState, verdict: str, pro_total: int, def_total: int) -> str:
    pro_fallacies = len([f for f in state["fallacy_alerts"] if f.agent == "prosecutor"])
    def_fallacies = len([f for f in state["fallacy_alerts"] if f.agent == "defender"])

    prompt = (
        f'Debate on: "{state["claim"]}"\n'
        f"Final scores — Prosecutor: {pro_total}, Defender: {def_total}. Winner: {verdict}.\n"
        f"Fallacies caught — Prosecutor: {pro_fallacies}, Defender: {def_fallacies}.\n\n"
        f"In 2 sentences, explain why {verdict} won. Be specific about the strongest argument and evidence quality."
    )
    return chat(VERDICT_PROMPT, prompt, model=PRO)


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
