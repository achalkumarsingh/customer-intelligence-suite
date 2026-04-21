"""
Search and intelligence query schemas.
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel


class SearchQuery(BaseModel):
    """Natural language or structured search."""
    query: str
    resource_type: Optional[str] = None  # "ticket", "call", "all"
    filters: Optional[Dict[str, Any]] = None
    limit: int = 20
    offset: int = 0


class SearchResult(BaseModel):
    resource_type: str
    resource_id: str
    title: str
    snippet: str
    relevance_score: float
    metadata: Dict[str, Any]


class SearchResponse(BaseModel):
    query: str
    results: List[SearchResult]
    total: int
    ai_summary: Optional[str] = None  # AI-generated summary of results


class NaturalLanguageQuery(BaseModel):
    """For questions like 'show me tickets with escalation risk'."""
    question: str


class IntelligenceResponse(BaseModel):
    question: str
    answer: str
    supporting_data: List[Dict[str, Any]]
    confidence: float
