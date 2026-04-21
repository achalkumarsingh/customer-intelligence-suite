"""
Knowledge Base endpoints — gap detection + article management.
"""

from typing import List, Dict, Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.user import User
from app.models.knowledge_base import KnowledgeBaseArticle
from app.models.knowledge_gap import KnowledgeGap, GapStatus
from app.middleware.auth import get_current_user, require_supervisor
from app.services.knowledge.gap_detector import GapDetector
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/knowledge", tags=["Knowledge Base"])


# ── Schemas ────────────────────────────────────────────────────────────────────

class ArticleCreate(BaseModel):
    title: str
    content: str
    category: Optional[str] = None
    tags: Optional[List[str]] = []


class ArticleUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    category: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None


class ArticleResponse(BaseModel):
    id: UUID
    title: str
    content: str
    category: Optional[str]
    tags: List[str]
    is_active: bool
    times_referenced: float
    created_at: Any
    updated_at: Any

    model_config = {"from_attributes": True}


# ── KB Article CRUD ─────────────────────────────────────────────────────────────

@router.get("/articles", response_model=List[ArticleResponse])
async def list_articles(
    category: Optional[str] = None,
    active_only: bool = Query(True),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all KB articles."""
    stmt = select(KnowledgeBaseArticle)
    if active_only:
        stmt = stmt.where(KnowledgeBaseArticle.is_active == True)
    if category:
        stmt = stmt.where(KnowledgeBaseArticle.category == category)
    stmt = stmt.order_by(KnowledgeBaseArticle.times_referenced.desc()).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/articles", response_model=ArticleResponse)
async def create_article(
    payload: ArticleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Create a new KB article."""
    article = KnowledgeBaseArticle(
        title=payload.title,
        content=payload.content,
        category=payload.category,
        tags=payload.tags or [],
    )
    db.add(article)
    await db.flush()
    await log_action(db, "knowledge.article_created", "article", str(article.id), user_id=current_user.id)
    return article


@router.get("/articles/search")
async def search_articles(
    q: str = Query(..., min_length=2),
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search KB articles by keyword."""
    result = await db.execute(
        select(KnowledgeBaseArticle).where(KnowledgeBaseArticle.is_active == True).limit(limit * 5)
    )
    articles = result.scalars().all()

    keywords = [w for w in q.lower().split() if len(w) > 2]
    scored = []
    for a in articles:
        text = f"{a.title} {a.content} {' '.join(a.tags or [])}".lower()
        score = sum(1 for kw in keywords if kw in text)
        if score > 0:
            scored.append((score, a))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [
        {"id": str(a.id), "title": a.title, "category": a.category,
         "content_preview": a.content[:200], "relevance_score": s}
        for s, a in scored[:limit]
    ]


@router.get("/articles/{article_id}", response_model=ArticleResponse)
async def get_article(
    article_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a single KB article."""
    article = await db.get(KnowledgeBaseArticle, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return article


@router.put("/articles/{article_id}", response_model=ArticleResponse)
async def update_article(
    article_id: UUID,
    payload: ArticleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Update a KB article."""
    article = await db.get(KnowledgeBaseArticle, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    if payload.title is not None:
        article.title = payload.title
    if payload.content is not None:
        article.content = payload.content
    if payload.category is not None:
        article.category = payload.category
    if payload.tags is not None:
        article.tags = payload.tags
    if payload.is_active is not None:
        article.is_active = payload.is_active

    await db.flush()
    await log_action(db, "knowledge.article_updated", "article", str(article_id), user_id=current_user.id)
    return article


@router.delete("/articles/{article_id}")
async def delete_article(
    article_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Soft-delete (deactivate) a KB article."""
    article = await db.get(KnowledgeBaseArticle, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    article.is_active = False
    await db.flush()
    await log_action(db, "knowledge.article_deleted", "article", str(article_id), user_id=current_user.id)
    return {"status": "deleted"}


@router.post("/articles/from-gap/{gap_id}", response_model=ArticleResponse)
async def publish_article_from_gap(
    gap_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Publish a KB article from an AI-drafted gap suggestion and mark the gap resolved."""
    gap = await db.get(KnowledgeGap, gap_id)
    if not gap:
        raise HTTPException(status_code=404, detail="Gap not found")
    if not gap.suggested_article_title or not gap.suggested_article_content:
        raise HTTPException(status_code=400, detail="Gap has no suggested article content to publish")

    article = KnowledgeBaseArticle(
        title=gap.suggested_article_title,
        content=gap.suggested_article_content,
        category="AI Generated",
        tags=[gap.gap_type.value, gap.topic[:50]],
    )
    db.add(article)
    gap.status = GapStatus.RESOLVED
    await db.flush()

    await log_action(db, "knowledge.article_published_from_gap", "article", str(article.id), user_id=current_user.id)
    return article


# ── Gap Detection ───────────────────────────────────────────────────────────────

@router.post("/gaps/analyze")
async def analyze_kb_gaps(
    days: int = Query(30, ge=7, le=365),
    accuracy_threshold: float = Query(60.0, ge=0, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Analyze KB gaps based on low-accuracy tickets."""
    detector = GapDetector(db)
    result = await detector.analyze_kb_gaps(days, accuracy_threshold)
    await log_action(db, "knowledge.gaps_analyzed", "system", "", user_id=current_user.id)
    return result


@router.get("/gaps/open")
async def get_open_gaps(
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """Get all KB gaps (all statuses)."""
    detector = GapDetector(db)
    return await detector.get_open_gaps(limit)


@router.get("/gaps/{gap_id}")
async def get_gap_details(
    gap_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get detailed information about a KB gap."""
    detector = GapDetector(db)
    gap = await detector.get_gap_details(gap_id)
    if not gap:
        raise HTTPException(status_code=404, detail="Gap not found")
    return gap


@router.post("/gaps/{gap_id}/in-progress")
async def mark_gap_in_progress(
    gap_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, str]:
    """Mark a KB gap as being worked on."""
    detector = GapDetector(db)
    success = await detector.mark_gap_in_progress(gap_id)
    if not success:
        raise HTTPException(status_code=404, detail="Gap not found")
    await log_action(db, "knowledge.gap_in_progress", "gap", str(gap_id), user_id=current_user.id)
    return {"status": "in_progress"}


@router.post("/gaps/{gap_id}/resolved")
async def mark_gap_resolved(
    gap_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, str]:
    """Mark a KB gap as resolved."""
    detector = GapDetector(db)
    success = await detector.mark_gap_resolved(gap_id)
    if not success:
        raise HTTPException(status_code=404, detail="Gap not found")
    await log_action(db, "knowledge.gap_resolved", "gap", str(gap_id), user_id=current_user.id)
    return {"status": "resolved"}
