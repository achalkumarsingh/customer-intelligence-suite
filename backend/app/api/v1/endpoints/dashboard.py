"""
Management Dashboard endpoints — aggregated metrics and insights.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.middleware.auth import get_current_user, require_supervisor

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview")
async def get_overview(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    team_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Get high-level dashboard overview with key metrics."""
    from app.services.dashboard.dashboard_service import DashboardService
    service = DashboardService(db)
    return await service.get_overview(start_date, end_date, team_id)


@router.get("/leaderboard")
async def get_leaderboard(
    limit: int = Query(10, ge=1, le=50),
    bottom: bool = Query(False, description="Show bottom performers instead"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get agent performance leaderboard."""
    from app.services.dashboard.dashboard_service import DashboardService
    service = DashboardService(db)
    return await service.get_agent_leaderboard(limit, bottom)


@router.get("/escalation-trends")
async def get_escalation_trends(
    days: int = Query(30, ge=7, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get daily escalation trends."""
    from app.services.dashboard.dashboard_service import DashboardService
    service = DashboardService(db)
    return await service.get_escalation_trends(days)


@router.get("/compliance-heatmap")
async def get_compliance_heatmap(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get compliance risk heatmap by category and severity."""
    from app.services.dashboard.dashboard_service import DashboardService
    service = DashboardService(db)
    return await service.get_compliance_heatmap()


@router.get("/sentiment-distribution")
async def get_sentiment_distribution(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, int]:
    """Get distribution of customer sentiment labels."""
    from app.services.dashboard.dashboard_service import DashboardService
    service = DashboardService(db)
    return await service.get_sentiment_distribution()


# ---- Team Comparison & AI Insights (Feature 5) ----

@router.get("/team/comparison")
async def get_team_comparison(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Get team performance vs company averages with AI insights."""
    from app.services.dashboard.dashboard_service import DashboardService
    from app.services.ai.llm_client import chat_completion_json
    from app.services.ai.prompts import TEAM_INSIGHTS_SYSTEM

    service = DashboardService(db)

    # Get leaderboard data
    leaderboard = await service.get_agent_leaderboard(limit=50)
    overview = await service.get_overview()

    # Calculate team stats
    team_avg = sum([a["avg_score"] for a in leaderboard]) / len(leaderboard) if leaderboard else 0
    company_avg = overview.get("avg_ticket_score", 0)

    top_perf = f"{leaderboard[0]['agent_name']} ({leaderboard[0]['avg_score']})" if leaderboard else "N/A"
    bottom_perf = f"{leaderboard[-1]['agent_name']} ({leaderboard[-1]['avg_score']})" if leaderboard else "N/A"

    # Get AI insights
    user_prompt = f"""
Team Performance Metrics:
- Team Average Score: {team_avg:.1f}/100
- Company Average: {company_avg:.1f}/100
- Performance Difference: {team_avg - company_avg:+.1f} points
- Agents Analyzed: {len(leaderboard)}
- Escalation Rate: {overview.get('escalation_rate', 0):.1%}

Top Performer: {top_perf}
Bottom Performer: {bottom_perf}

Provide:
- team_performance_level: excellent | good | average | needs_improvement
- key_strengths: list of 2-3 team strengths
- improvement_areas: list of 2-3 areas for improvement
- coaching_recommendations: 2-3 specific coaching actions
"""

    try:
        insights = await chat_completion_json(
            messages=[
                {"role": "system", "content": TEAM_INSIGHTS_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=1000,
        )
    except Exception:
        diff = team_avg - company_avg
        insights = {
            "team_performance_level": "good" if diff >= 0 else "needs_improvement",
            "key_strengths": ["Data collected — AI insights unavailable"],
            "improvement_areas": ["AI model not reachable at this time"],
            "coaching_recommendations": ["Retry once the LLM service is available"],
        }

    return {
        "team_average": round(team_avg, 1),
        "company_average": company_avg,
        "difference": round(team_avg - company_avg, 1),
        "agent_count": len(leaderboard),
        "escalation_rate": overview.get("escalation_rate", 0),
        "top_performer": leaderboard[0] if leaderboard else None,
        "bottom_performer": leaderboard[-1] if leaderboard else None,
        "insights": insights,
    }


@router.get("/team/coaching-plan")
async def get_team_coaching_plan(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get personalized coaching plans for underperforming agents."""
    from app.services.dashboard.dashboard_service import DashboardService

    service = DashboardService(db)

    # Get bottom performers
    bottom = await service.get_agent_leaderboard(limit=50, bottom=True)
    coaching_plans = []

    for agent in bottom[:5]:  # Focus on bottom 5
        if agent["avg_score"] < 75:  # Only for agents below 75
            coaching_plans.append({
                "agent_id": agent["agent_id"],
                "agent_name": agent["agent_name"],
                "current_score": agent["avg_score"],
                "target_score": 85,
                "gap": 85 - agent["avg_score"],
                "tickets_audited": agent["ticket_count"],
                "recommended_focus": "accuracy" if agent["avg_score"] < 70 else "efficiency",
                "training_link": f"/training/agent/{agent['agent_id']}",
            })

    return coaching_plans
