"""
Export all models so Alembic and the app can discover them.
"""

from app.models.user import User, Team, UserRole, AgentTier
from app.models.customer import Customer
from app.models.ticket import Ticket, TicketMessage, TicketChannel, TicketStatus, TicketPriority, CustomerIntent
from app.models.call import Call, CallType, CallStatus
from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.sentiment import SentimentAnalysis, CallSentimentAnalysis, SentimentLabel
from app.models.compliance import ComplianceFlag, ComplianceFlagType, ComplianceSeverity
from app.models.coaching import CoachingNote, AgentPerformanceSummary, CoachingCategory
from app.models.knowledge_base import KnowledgeBaseArticle
from app.models.audit_log import AuditLog
from app.models.alerts import ChurnAlert, SLAAlert, CustomerInsight, RiskLevel, AlertStatus, SLARiskLevel
from app.models.reports import QualityReport, ReportType
from app.models.knowledge_gap import KnowledgeGap, GapType, GapStatus, GapPriority
from app.models.company_integration import CompanyIntegration, AssignmentStrategy

__all__ = [
    "User", "Team", "UserRole", "AgentTier",
    "Customer",
    "Ticket", "TicketMessage", "TicketChannel", "TicketStatus", "TicketPriority", "CustomerIntent",
    "Call", "CallType", "CallStatus",
    "TicketAuditScore", "CallAuditScore",
    "SentimentAnalysis", "CallSentimentAnalysis", "SentimentLabel",
    "ComplianceFlag", "ComplianceFlagType", "ComplianceSeverity",
    "CoachingNote", "AgentPerformanceSummary", "CoachingCategory",
    "KnowledgeBaseArticle",
    "AuditLog",
    "ChurnAlert", "SLAAlert", "CustomerInsight", "RiskLevel", "AlertStatus", "SLARiskLevel",
    "QualityReport", "ReportType",
    "KnowledgeGap", "GapType", "GapStatus", "GapPriority",
    "CompanyIntegration", "AssignmentStrategy",
]
