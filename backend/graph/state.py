from typing import TypedDict, List, Optional
from dataclasses import dataclass, field


@dataclass
class Argument:
    agent: str
    round: int
    content: str
    evidence: str
    inference: str
    sources: List[dict] = field(default_factory=list)  # RAG source URLs


@dataclass
class FallacyAlert:
    agent: str
    round: int
    fallacy_type: str
    severity: str
    quote: str
    explanation: str


@dataclass
class RoundScore:
    round: int
    pro_logic: int
    pro_evidence: int
    pro_rhetoric: int
    def_logic: int
    def_evidence: int
    def_rhetoric: int
    round_winner: str
    reasoning: str


class DebateState(TypedDict):
    debate_id: str                  # unique ID — used for RAG collection isolation
    claim: str
    round_num: int
    max_rounds: int
    user_id: Optional[str]          # set if user is logged in (Supabase)
    pro_arguments: List[Argument]
    def_arguments: List[Argument]
    fallacy_alerts: List[FallacyAlert]
    round_scores: List[RoundScore]
    pro_total: int
    def_total: int
    verdict: Optional[str]
    confidence: Optional[int]
    verdict_reasoning: Optional[str]
    stream_events: List[dict]
