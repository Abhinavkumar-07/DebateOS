import json
from agents.gemini_client import chat, FLASH
from graph.state import DebateState, FallacyAlert

FALLACY_TYPES = [
    "Strawman argument", "Ad hominem", "False dichotomy", "Slippery slope",
    "Appeal to authority", "Weak evidence", "Hasty generalisation",
    "Circular reasoning", "Red herring", "Appeal to emotion",
    "Post hoc reasoning", "Loaded question",
]

SYSTEM_PROMPT = f"""You are a rigorous logical fallacy detector.
Analyse the given argument for logical fallacies.

Fallacy types you know:
{chr(10).join(f'- {f}' for f in FALLACY_TYPES)}

If you find a fallacy respond with JSON only (no markdown, no extra text):
{{"found": true, "fallacy_type": "exact name from the list", "severity": "low|medium|high", "quote": "the specific phrase (max 15 words)", "explanation": "one sentence why this is a fallacy"}}

If NO fallacy found respond with:
{{"found": false}}

Be strict. Only flag clear unambiguous fallacies."""


def run_fallacy_detector(state: DebateState, agent: str) -> DebateState:
    round_num = state["round_num"]
    args = state["pro_arguments"] if agent == "prosecutor" else state["def_arguments"]
    if not args:
        return state

    latest = args[-1]
    argument_text = (
        f"Argument: {latest.content}\n"
        f"Evidence: {latest.evidence}\n"
        f"Inference: {latest.inference}"
    )

    raw = chat(SYSTEM_PROMPT, f"Analyse this argument for fallacies:\n\n{argument_text}", model=FLASH)
    data = _parse(raw)

    new_alerts = list(state["fallacy_alerts"])
    new_events = list(state["stream_events"])

    if data.get("found"):
        alert = FallacyAlert(
            agent=agent,
            round=round_num,
            fallacy_type=data["fallacy_type"],
            severity=data["severity"],
            quote=data["quote"],
            explanation=data["explanation"],
        )
        new_alerts.append(alert)
        new_events.append({
            "type": "fallacy_alert",
            "agent": agent,
            "round": round_num,
            "fallacy_type": data["fallacy_type"],
            "severity": data["severity"],
            "quote": data["quote"],
            "explanation": data["explanation"],
        })

    return {**state, "fallacy_alerts": new_alerts, "stream_events": new_events}


def run_fallacy_detector_pro(state: DebateState) -> DebateState:
    return run_fallacy_detector(state, "prosecutor")


def run_fallacy_detector_def(state: DebateState) -> DebateState:
    return run_fallacy_detector(state, "defender")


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
    try:
        return json.loads(text)
    except Exception:
        return {"found": False}
