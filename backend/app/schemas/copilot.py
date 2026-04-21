"""
Agent Copilot schemas — draft generation and KB suggestions.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from pydantic import BaseModel


class DraftRequest(BaseModel):
    ticket_id: UUID
    agent_instructions: Optional[str] = None  # Optional agent-provided context
    tone: str = "professional"  # professional, empathetic, formal, casual
    include_kb_articles: bool = True


class DraftResponse(BaseModel):
    draft_text: str
    tone_used: str
    suggested_kb_articles: List[Dict[str, Any]]
    detected_missing_info: List[str]
    sla_warning: Optional[str] = None
    confidence_score: float


class KBSearchRequest(BaseModel):
    query: str
    limit: int = 5


class KBArticleResponse(BaseModel):
    id: UUID
    title: str
    content: str
    category: Optional[str]
    relevance_score: float

    model_config = {"from_attributes": True}


class CopilotSuggestion(BaseModel):
    """Real-time suggestions for agent while drafting."""
    suggestion_type: str  # "empathy", "resolution", "kb_article", "missing_info"
    text: str
    confidence: float
