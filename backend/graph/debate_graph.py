from typing import Optional, AsyncGenerator
import asyncio
from concurrent.futures import ThreadPoolExecutor

from langgraph.graph import StateGraph, END
from graph.state import DebateState
from agents.prosecutor import run_prosecutor
from agents.defender import run_defender
from agents.fallacy_detector import run_fallacy_detector_pro, run_fallacy_detector_def
from agents.judge import run_judge


def should_continue(state: DebateState) -> str:
    return "end" if state["verdict"] is not None else "continue"


def build_debate_graph():
    graph = StateGraph(DebateState)
    graph.add_node("prosecutor", run_prosecutor)
    graph.add_node("fallacy_pro", run_fallacy_detector_pro)
    graph.add_node("defender", run_defender)
    graph.add_node("fallacy_def", run_fallacy_detector_def)
    graph.add_node("judge", run_judge)
    graph.set_entry_point("prosecutor")
    graph.add_edge("prosecutor", "fallacy_pro")
    graph.add_edge("fallacy_pro", "defender")
    graph.add_edge("defender", "fallacy_def")
    graph.add_edge("fallacy_def", "judge")
    graph.add_conditional_edges("judge", should_continue, {"continue": "prosecutor", "end": END})
    return graph.compile()


debate_graph = build_debate_graph()


def _run_debate_sync(claim, max_rounds, debate_id, user_id, event_queue):
    initial_state: DebateState = {
        "debate_id": debate_id, "claim": claim, "round_num": 1,
        "max_rounds": max_rounds, "user_id": user_id,
        "pro_arguments": [], "def_arguments": [], "fallacy_alerts": [],
        "round_scores": [], "pro_total": 0, "def_total": 0,
        "verdict": None, "confidence": None, "verdict_reasoning": None,
        "stream_events": [],
    }
    prev_event_count = 0
    state = initial_state
    for chunk in debate_graph.stream(state):
        for node_name, updated_state in chunk.items():
            new_events = updated_state.get("stream_events", [])[prev_event_count:]
            for event in new_events:
                event_queue.append(event)
            prev_event_count = len(updated_state.get("stream_events", []))
            state = updated_state
    event_queue.append({"type": "__done__", "final_state": state})


async def stream_debate(claim, max_rounds=3, debate_id=None, user_id=None, pdf_debate_id=None):
    import uuid as _uuid
    if not debate_id:
        debate_id = str(_uuid.uuid4())
    rag_id = pdf_debate_id if pdf_debate_id else debate_id
    event_queue = []
    done = False
    loop = asyncio.get_event_loop()
    executor = ThreadPoolExecutor(max_workers=1)
    future = loop.run_in_executor(executor, _run_debate_sync, claim, max_rounds, rag_id, user_id, event_queue)
    yielded = 0
    while not done:
        if future.done():
            done = True
            if future.exception():
                yield {"type": "error", "message": str(future.exception())}
                return
        while yielded < len(event_queue):
            event = event_queue[yielded]
            if event.get("type") == "__done__":
                done = True
                break
            yield event
            yielded += 1
        if not done:
            await asyncio.sleep(0.1)
    while yielded < len(event_queue):
        event = event_queue[yielded]
        if event.get("type") != "__done__":
            yield event
        yielded += 1