"""
Database seed script — populates dev database with comprehensive sample data.
Run: python -m scripts.seed_data
"""

import asyncio
import sys
import os
from datetime import datetime, timedelta, timezone
from uuid import uuid4

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database import async_session_factory, init_db
from app.core.security import hash_password
from app.models.user import User, Team, UserRole, AgentTier
from app.models.customer import Customer
from app.models.ticket import Ticket, TicketMessage, TicketChannel, TicketStatus, TicketPriority
from app.models.call import Call, CallType, CallStatus
from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.sentiment import SentimentAnalysis, SentimentLabel, CallSentimentAnalysis
from app.models.compliance import ComplianceFlag, ComplianceFlagType, ComplianceSeverity
from app.models.coaching import CoachingNote, CoachingCategory, AgentPerformanceSummary
from app.models.knowledge_base import KnowledgeBaseArticle
from app.models.knowledge_gap import KnowledgeGap, GapType, GapPriority, GapStatus
from app.models.alerts import ChurnAlert, SLAAlert, CustomerInsight, RiskLevel, AlertStatus, SLARiskLevel
from app.models.reports import QualityReport, ReportType
from app.models.company_integration import CompanyIntegration
from app.models.ai_model_config import AIModelConfig, AIProvider
from app.utils.ticket_utils import generate_ticket_number

now = datetime.now(timezone.utc)


async def seed():
    """Seed the database with comprehensive sample data."""
    await init_db()

    async with async_session_factory() as db:
        # ============================================================
        # 1. TEAMS
        # ============================================================
        team1 = Team(name="Tier 1 Support", description="Front-line support team")
        team2 = Team(name="Technical Support", description="Technical escalation team")
        team3 = Team(name="Complaints & Retention", description="Handles complaints and retention")
        db.add_all([team1, team2, team3])
        await db.flush()

        # ============================================================
        # 2. USERS (6 users: admin, supervisor, 3 agents, viewer)
        # ============================================================
        admin = User(
            email="achal@signitysolutions.com",
            hashed_password=hash_password("admin123"),
            full_name="achal kumar",
            role=UserRole.ADMIN,
        )
        admin2 = User(
            email="yash@signitysolutions.com",
            hashed_password=hash_password("admin123"),
            full_name="yash kumar",
            role=UserRole.ADMIN,
        )
        supervisor = User(
            email="aditya@signitysolutions.com",
            hashed_password=hash_password("super123"),
            full_name="aditya kumar",
            role=UserRole.SUPERVISOR,
            team_id=team1.id,
        )
        agent1 = User(
            email="aman@signitysolutions.com",
            hashed_password=hash_password("agent123"),
            full_name="aman kumar",
            role=UserRole.AGENT,
            agent_tier=AgentTier.L1,
            team_id=team1.id,
        )
        agent2 = User(
            email="sahil@signitysolutions.com",
            hashed_password=hash_password("agent123"),
            full_name="sahil kumar",
            role=UserRole.AGENT,
            agent_tier=AgentTier.L2,
            team_id=team2.id,
        )
        agent3 = User(
            email="harsh@signitysolutions.com",
            hashed_password=hash_password("agent123"),
            full_name="harsh kumar",
            role=UserRole.AGENT,
            agent_tier=AgentTier.COMPLAINTS,
            team_id=team3.id,
        )
        viewer = User(
            email="saksham@signitysolutions.com",
            hashed_password=hash_password("viewer123"),
            full_name="saksham kumar",
            role=UserRole.VIEWER,
        )
        users = [admin, admin2, supervisor, agent1, agent2, agent3, viewer]
        db.add_all(users)
        await db.flush()

        # Link supervisor to team
        team1.supervisor_id = supervisor.id

        # ============================================================
        # 3. CUSTOMERS (8 customers with varied tiers)
        # ============================================================
        customers = [
            Customer(email="john@example.com", full_name="John Smith", phone="+1-555-0101", company="Acme Corp", account_tier="enterprise", is_high_value=True, lifetime_value=15000),
            Customer(email="jane@example.com", full_name="Jane Doe", phone="+1-555-0102", company="TechStart", account_tier="standard", lifetime_value=2500),
            Customer(email="bob@example.com", full_name="Bob Wilson", phone="+1-555-0103", account_tier="enterprise", is_high_value=True, lifetime_value=50000),
            Customer(email="alice@example.com", full_name="Alice Brown", phone="+1-555-0104", company="StartupXYZ", account_tier="standard", lifetime_value=800),
            Customer(email="charlie@example.com", full_name="Charlie Davis", phone="+1-555-0105", company="BigCo", account_tier="premium", lifetime_value=8000),
            Customer(email="diana@example.com", full_name="Diana Prince", phone="+1-555-0106", company="WonderTech", account_tier="premium", is_high_value=True, lifetime_value=22000),
            Customer(email="eric@example.com", full_name="Eric Foster", phone="+1-555-0107", company="SmallBiz", account_tier="free", lifetime_value=0),
            Customer(email="fiona@example.com", full_name="Fiona Green", phone="+1-555-0108", company="MegaCorp", account_tier="enterprise", is_high_value=True, lifetime_value=75000),
        ]
        db.add_all(customers)
        await db.flush()

        # ============================================================
        # 4. TICKETS (8 tickets with varied statuses, channels, priorities)
        # ============================================================
        tickets_data = [
            dict(subject="Cannot access my account after password reset",
                 description="I reset my password but still cannot log in. Getting 'invalid credentials' error.",
                 channel=TicketChannel.EMAIL, status=TicketStatus.IN_PROGRESS, priority=TicketPriority.HIGH,
                 customer_id=customers[0].id, agent_id=agent1.id, source="email"),
            dict(subject="Requesting refund for subscription charge",
                 description="I was charged for a subscription I cancelled last month.",
                 channel=TicketChannel.CHAT, status=TicketStatus.OPEN, priority=TicketPriority.MEDIUM,
                 customer_id=customers[1].id, agent_id=agent1.id, source="chat"),
            dict(subject="API rate limiting is too aggressive",
                 description="Our application is hitting rate limits even though we're on the enterprise plan.",
                 channel=TicketChannel.EMAIL, status=TicketStatus.ESCALATED, priority=TicketPriority.CRITICAL,
                 customer_id=customers[2].id, agent_id=agent2.id, source="email"),
            dict(subject="Mobile app crashes on login",
                 description="The iOS app crashes every time I tap the login button. iPhone 15, iOS 17.4.",
                 channel=TicketChannel.WEB_FORM, status=TicketStatus.OPEN, priority=TicketPriority.HIGH,
                 customer_id=customers[3].id, agent_id=None, source="widget"),
            dict(subject="Invoice discrepancy for Q1 billing",
                 description="Our invoice shows $2,400 but we should only be charged $1,800 based on our plan.",
                 channel=TicketChannel.EMAIL, status=TicketStatus.WAITING_CUSTOMER, priority=TicketPriority.MEDIUM,
                 customer_id=customers[4].id, agent_id=agent3.id, source="email"),
            dict(subject="Feature request: Dark mode for dashboard",
                 description="Would love to have a dark mode option in the admin dashboard. Eyes hurt after long shifts.",
                 channel=TicketChannel.CHAT, status=TicketStatus.RESOLVED, priority=TicketPriority.LOW,
                 customer_id=customers[5].id, agent_id=agent1.id, source="chat"),
            dict(subject="Data export taking too long",
                 description="Trying to export 6 months of data but it times out every time after 10 minutes.",
                 channel=TicketChannel.PHONE, status=TicketStatus.IN_PROGRESS, priority=TicketPriority.HIGH,
                 customer_id=customers[6].id, agent_id=agent2.id, source="phone"),
            dict(subject="SSO integration broken after update",
                 description="After the latest platform update, our SSO login redirects to a blank page. 200+ employees affected.",
                 channel=TicketChannel.EMAIL, status=TicketStatus.ESCALATED, priority=TicketPriority.CRITICAL,
                 customer_id=customers[7].id, agent_id=agent2.id, source="email",
                 sla_deadline=now + timedelta(hours=2)),
        ]

        tickets = []
        for td in tickets_data:
            sla = td.pop("sla_deadline", None)
            t = Ticket(ticket_number=generate_ticket_number(), sla_deadline=sla, **td)
            db.add(t)
            await db.flush()
            tickets.append(t)

        # ============================================================
        # 5. TICKET MESSAGES
        # ============================================================
        messages_data = [
            # Ticket 0 — password reset (4 messages)
            (tickets[0].id, "customer", customers[0].full_name, "Hi, I've been trying to log into my account for the past 2 hours. I reset my password using the forgot password link but it still says invalid credentials. This is very frustrating as I have urgent work to complete."),
            (tickets[0].id, "agent", agent1.full_name, "Hello John, thank you for reaching out. I understand how frustrating this must be. Let me look into your account right away. It appears the password reset may not have fully propagated. Let me manually reset it for you."),
            (tickets[0].id, "customer", customers[0].full_name, "I've already tried resetting it 3 times! This is the third time I'm contacting support about login issues this month. Your system is clearly broken."),
            (tickets[0].id, "agent", agent1.full_name, "I sincerely apologize for the repeated inconvenience. I've escalated this to our technical team. In the meantime, I've generated a temporary access link valid for 24 hours. You should receive it at your email within 5 minutes."),
            # Ticket 1 — refund (3 messages)
            (tickets[1].id, "customer", customers[1].full_name, "I cancelled my premium subscription on January 5th but I was still charged $49.99 on February 1st. I want a full refund immediately."),
            (tickets[1].id, "agent", agent1.full_name, "Hi Jane, I can see the charge. I'll issue a refund of $49.99 to your card ending in 4242. You should see it in 3-5 business days."),
            (tickets[1].id, "customer", customers[1].full_name, "Thank you, that was quick. I appreciate the help."),
            # Ticket 2 — API rate limiting (2 messages)
            (tickets[2].id, "customer", customers[2].full_name, "We're on the enterprise plan with a 10,000 RPM limit, but we're getting 429 errors at around 5,000 RPM. This is causing production outages."),
            (tickets[2].id, "agent", agent2.full_name, "I can see your enterprise account should have 10,000 RPM. There might be a misconfiguration. I'm escalating this to infrastructure with P1 priority."),
            # Ticket 3 — mobile crash (1 message)
            (tickets[3].id, "customer", customers[3].full_name, "Your iOS app crashes immediately on the login screen. I've tried reinstalling and restarting my phone. Nothing works. I need to access my account urgently."),
            # Ticket 4 — invoice (3 messages)
            (tickets[4].id, "customer", customers[4].full_name, "Our Q1 invoice shows $2,400 but our contract says $1,800/quarter. Please correct this immediately."),
            (tickets[4].id, "agent", agent3.full_name, "Hi Charlie, I've reviewed your account. It looks like you were charged for 3 additional users added in February. I'll send you the detailed breakdown."),
            (tickets[4].id, "customer", customers[4].full_name, "Okay, I need to check with our IT team about those additional users. I'll get back to you."),
            # Ticket 5 — feature request (2 messages)
            (tickets[5].id, "customer", customers[5].full_name, "Would love to have dark mode in the dashboard. My eyes hurt after long shifts."),
            (tickets[5].id, "agent", agent1.full_name, "Great suggestion Diana! I've forwarded this to our product team. Dark mode is actually on our Q2 roadmap. Thanks for the feedback!"),
            # Ticket 6 — data export (2 messages)
            (tickets[6].id, "customer", customers[6].full_name, "I've been trying to export my data for 3 days now. It always times out. I need this data for a compliance audit."),
            (tickets[6].id, "agent", agent2.full_name, "I understand the urgency. For large exports, try breaking it into monthly chunks. I'm also looking into increasing the timeout for your account."),
            # Ticket 7 — SSO broken (3 messages)
            (tickets[7].id, "customer", customers[7].full_name, "SSO is completely broken after your update. 200+ employees cannot access the platform. This is a P0 for us."),
            (tickets[7].id, "agent", agent2.full_name, "I'm extremely sorry for the disruption. I've immediately escalated to our engineering team. We're rolling back the SSO changes now. ETA 30 minutes."),
            (tickets[7].id, "customer", customers[7].full_name, "30 minutes is too long. We're losing thousands of dollars per hour. I need to speak with your VP of Engineering."),
        ]
        for tid, stype, sname, content in messages_data:
            db.add(TicketMessage(ticket_id=tid, sender_type=stype, sender_name=sname, content=content))

        # ============================================================
        # 6. CALLS (5 calls with varied types and statuses)
        # ============================================================
        calls = [
            Call(call_reference=f"CALL-{1001}", call_type=CallType.SUPPORT, status=CallStatus.ANALYZED,
                 customer_id=customers[0].id, agent_id=agent1.id, duration_seconds=342,
                 call_started_at=now - timedelta(hours=5), call_ended_at=now - timedelta(hours=5) + timedelta(seconds=342),
                 transcript_raw="Customer: I can't log in.\nAgent: Let me help you with that.\nCustomer: I've tried 3 times.\nAgent: I'll reset your credentials now.",
                 summary="Customer called about login issues. Agent reset credentials successfully."),
            Call(call_reference=f"CALL-{1002}", call_type=CallType.COMPLAINTS, status=CallStatus.ANALYZED,
                 customer_id=customers[2].id, agent_id=agent3.id, duration_seconds=780,
                 call_started_at=now - timedelta(hours=3), call_ended_at=now - timedelta(hours=3) + timedelta(seconds=780),
                 transcript_raw="Customer: I'm very unhappy with the service.\nAgent: I understand your frustration.\nCustomer: Your API has been down 3 times this week.\nAgent: Let me connect you with our technical lead.",
                 escalation_risk=0.85,
                 summary="Angry customer about repeated API downtime. Escalated to technical lead."),
            Call(call_reference=f"CALL-{1003}", call_type=CallType.TECHNICAL, status=CallStatus.TRANSCRIBED,
                 customer_id=customers[7].id, agent_id=agent2.id, duration_seconds=1200,
                 call_started_at=now - timedelta(hours=1), call_ended_at=now - timedelta(hours=1) + timedelta(seconds=1200),
                 transcript_raw="Customer: SSO is broken.\nAgent: We're aware and working on it.\nCustomer: 200 employees can't work.\nAgent: Rolling back now, ETA 30 minutes."),
            Call(call_reference=f"CALL-{1004}", call_type=CallType.BILLING, status=CallStatus.PENDING_TRANSCRIPTION,
                 customer_id=customers[4].id, agent_id=agent3.id, duration_seconds=420,
                 call_started_at=now - timedelta(minutes=30)),
            Call(call_reference=f"CALL-{1005}", call_type=CallType.RETENTION, status=CallStatus.ANALYZED,
                 customer_id=customers[6].id, agent_id=agent3.id, duration_seconds=540,
                 call_started_at=now - timedelta(hours=8), call_ended_at=now - timedelta(hours=8) + timedelta(seconds=540),
                 transcript_raw="Customer: I want to cancel.\nAgent: I'm sorry to hear that. Can I ask what's not working?\nCustomer: The export feature is unusable.\nAgent: We have a fix coming next week. Can I offer a 20% discount?",
                 summary="Customer retention call. Offered 20% discount pending export fix."),
        ]
        db.add_all(calls)
        await db.flush()

        # ============================================================
        # 7. TICKET AUDIT SCORES (4 audited tickets)
        # ============================================================
        audits = [
            TicketAuditScore(
                ticket_id=tickets[0].id, agent_id=agent1.id, overall_score=78,
                greeting_score=85, compliance_score=72, accuracy_score=80,
                response_time_score=70, empathy_score=88, clarity_score=82,
                resolution_score=65, closure_score=75, team_avg_score=74, percentile_rank=68,
                score_explanations={
                    "greeting_score": {"score": 85, "reason": "Professional and empathetic opening", "evidence": "Hello John, thank you for reaching out."},
                    "empathy_score": {"score": 88, "reason": "Acknowledged frustration multiple times", "evidence": "I sincerely apologize for the repeated inconvenience."},
                    "resolution_score": {"score": 65, "reason": "Provided workaround but root cause not fixed", "evidence": "Generated temporary access link"},
                    "key_strengths": ["Strong empathy and acknowledgment", "Proactive escalation to technical team"],
                    "key_improvements": ["Should investigate root cause before offering workarounds", "Follow-up timeline not provided"],
                }),
            TicketAuditScore(
                ticket_id=tickets[1].id, agent_id=agent1.id, overall_score=62,
                greeting_score=50, compliance_score=68, accuracy_score=75,
                response_time_score=82, empathy_score=45, clarity_score=70,
                resolution_score=80, closure_score=55, team_avg_score=74, percentile_rank=35,
                score_explanations={
                    "empathy_score": {"score": 45, "reason": "Lacked acknowledgment of customer frustration about being wrongly charged", "evidence": "Hi, I can process your refund."},
                    "greeting_score": {"score": 50, "reason": "Minimal greeting without personalization", "evidence": "Hi, I can process your refund."},
                    "key_strengths": ["Quick resolution", "Accurate refund processing"],
                    "key_improvements": ["Open with empathy — acknowledge the inconvenience of being wrongly charged", "Confirm the cancellation was processed to prevent future charges"],
                }),
            TicketAuditScore(
                ticket_id=tickets[2].id, agent_id=agent2.id, overall_score=85,
                greeting_score=80, compliance_score=90, accuracy_score=88,
                response_time_score=75, empathy_score=78, clarity_score=90,
                resolution_score=82, closure_score=85, team_avg_score=74, percentile_rank=88,
                score_explanations={
                    "accuracy_score": {"score": 88, "reason": "Correctly identified potential misconfiguration", "evidence": "I notice there might be a misconfiguration on our side."},
                    "compliance_score": {"score": 90, "reason": "Proper escalation with P1 priority for production issue", "evidence": "I'm escalating this to our infrastructure team with a P1 priority."},
                    "key_strengths": ["Excellent technical accuracy", "Appropriate escalation with correct priority"],
                    "key_improvements": ["Could provide interim workaround while escalation is in progress"],
                }),
            TicketAuditScore(
                ticket_id=tickets[5].id, agent_id=agent1.id, overall_score=90,
                greeting_score=92, compliance_score=88, accuracy_score=85,
                response_time_score=95, empathy_score=90, clarity_score=92,
                resolution_score=88, closure_score=90, team_avg_score=74, percentile_rank=95,
                score_explanations={
                    "empathy_score": {"score": 90, "reason": "Validated the customer's suggestion positively", "evidence": "Great suggestion Diana!"},
                    "key_strengths": ["Warm and enthusiastic response", "Provided product roadmap context", "Fast response time"],
                    "key_improvements": ["Could offer a workaround (browser dark mode extension) in the meantime"],
                }),
        ]
        db.add_all(audits)

        # ============================================================
        # 8. CALL AUDIT SCORES (2 analyzed calls)
        # ============================================================
        call_audits = [
            CallAuditScore(
                call_id=calls[0].id, agent_id=agent1.id, overall_score=76,
                greeting_verification_score=80, knowledge_accuracy_score=78,
                diagnosis_effectiveness_score=72, listen_talk_ratio=0.6,
                empathy_score=82, deescalation_score=70, resolution_clarity_score=75, closure_score=78,
                team_avg_score=72, percentile_rank=65,
                score_explanations={"key_strengths": ["Good listening ratio", "Empathetic tone"], "key_improvements": ["Deeper root cause investigation needed"]}),
            CallAuditScore(
                call_id=calls[1].id, agent_id=agent3.id, overall_score=68,
                greeting_verification_score=72, knowledge_accuracy_score=65,
                diagnosis_effectiveness_score=60, listen_talk_ratio=0.45,
                empathy_score=75, deescalation_score=62, resolution_clarity_score=58, closure_score=65,
                team_avg_score=72, percentile_rank=40,
                score_explanations={"key_strengths": ["Acknowledged frustration early"], "key_improvements": ["Too much talking, not enough listening", "Should have offered concrete solution before escalating"]}),
        ]
        db.add_all(call_audits)

        # ============================================================
        # 9. SENTIMENT ANALYSES (4 tickets)
        # ============================================================
        sentiments = [
            SentimentAnalysis(
                ticket_id=tickets[0].id, overall_sentiment=SentimentLabel.NEGATIVE, overall_score=0.25,
                frustration_detected=0.82, escalation_likelihood=0.7, agent_empathy_score=0.85,
                frustration_triggers=["repeated login failures", "third contact this month"],
                empathy_evidence=["I understand how frustrating this must be", "I sincerely apologize"],
                sentiment_trajectory=[
                    {"message_index": 0, "sentiment": "negative", "score": 0.3, "sender": "customer"},
                    {"message_index": 1, "sentiment": "positive", "score": 0.7, "sender": "agent"},
                    {"message_index": 2, "sentiment": "angry", "score": 0.15, "sender": "customer"},
                    {"message_index": 3, "sentiment": "positive", "score": 0.75, "sender": "agent"},
                ]),
            SentimentAnalysis(
                ticket_id=tickets[1].id, overall_sentiment=SentimentLabel.NEUTRAL, overall_score=0.55,
                frustration_detected=0.35, escalation_likelihood=0.15, agent_empathy_score=0.4,
                frustration_triggers=["wrongly charged"],
                empathy_evidence=[],
                sentiment_trajectory=[
                    {"message_index": 0, "sentiment": "negative", "score": 0.3, "sender": "customer"},
                    {"message_index": 1, "sentiment": "neutral", "score": 0.5, "sender": "agent"},
                    {"message_index": 2, "sentiment": "positive", "score": 0.8, "sender": "customer"},
                ]),
            SentimentAnalysis(
                ticket_id=tickets[2].id, overall_sentiment=SentimentLabel.NEGATIVE, overall_score=0.2,
                frustration_detected=0.9, escalation_likelihood=0.85, agent_empathy_score=0.72,
                frustration_triggers=["production outages", "enterprise plan not honored"],
                empathy_evidence=["Thank you for reporting this"],
                sentiment_trajectory=[
                    {"message_index": 0, "sentiment": "angry", "score": 0.1, "sender": "customer"},
                    {"message_index": 1, "sentiment": "neutral", "score": 0.55, "sender": "agent"},
                ]),
            SentimentAnalysis(
                ticket_id=tickets[7].id, overall_sentiment=SentimentLabel.VERY_NEGATIVE, overall_score=0.1,
                frustration_detected=0.95, escalation_likelihood=0.95, agent_empathy_score=0.65,
                frustration_triggers=["200+ employees affected", "losing thousands per hour", "demands VP contact"],
                empathy_evidence=["I'm extremely sorry for the disruption"],
                sentiment_trajectory=[
                    {"message_index": 0, "sentiment": "angry", "score": 0.1, "sender": "customer"},
                    {"message_index": 1, "sentiment": "neutral", "score": 0.5, "sender": "agent"},
                    {"message_index": 2, "sentiment": "angry", "score": 0.05, "sender": "customer"},
                ]),
        ]
        db.add_all(sentiments)

        # ============================================================
        # 10. CALL SENTIMENT ANALYSES (2 calls)
        # ============================================================
        call_sentiments = [
            CallSentimentAnalysis(
                call_id=calls[0].id, overall_sentiment=SentimentLabel.NEUTRAL, overall_score=0.5,
                escalation_likelihood=0.2, agent_empathy_score=0.75,
                sentiment_timeline=[
                    {"timestamp": 0, "sentiment": "negative", "score": 0.3},
                    {"timestamp": 120, "sentiment": "neutral", "score": 0.5},
                    {"timestamp": 300, "sentiment": "positive", "score": 0.7},
                ]),
            CallSentimentAnalysis(
                call_id=calls[1].id, overall_sentiment=SentimentLabel.NEGATIVE, overall_score=0.2,
                escalation_likelihood=0.85, agent_empathy_score=0.6,
                frustration_peaks=[{"timestamp": 180, "trigger": "repeated API downtime"}],
                sentiment_timeline=[
                    {"timestamp": 0, "sentiment": "angry", "score": 0.15},
                    {"timestamp": 300, "sentiment": "negative", "score": 0.25},
                    {"timestamp": 600, "sentiment": "neutral", "score": 0.4},
                ]),
        ]
        db.add_all(call_sentiments)

        # ============================================================
        # 11. COMPLIANCE FLAGS (5 flags across tickets)
        # ============================================================
        comp_flags = [
            ComplianceFlag(
                ticket_id=tickets[0].id, agent_id=agent1.id,
                flag_type=ComplianceFlagType.PII_EXPOSURE, severity=ComplianceSeverity.HIGH,
                description="Customer shared account number in plain text without agent redaction.",
                evidence="My account number is ACC-2024-1234",
                evidence_location="Message 1"),
            ComplianceFlag(
                ticket_id=tickets[1].id, agent_id=agent1.id,
                flag_type=ComplianceFlagType.MISSING_DISCLOSURE, severity=ComplianceSeverity.MEDIUM,
                description="Agent did not disclose refund processing timeline upfront.",
                evidence="I'll issue a refund of $49.99",
                evidence_location="Message 2"),
            ComplianceFlag(
                ticket_id=tickets[2].id, agent_id=agent2.id,
                flag_type=ComplianceFlagType.PII_EXPOSURE, severity=ComplianceSeverity.CRITICAL,
                description="Customer shared API key in plain text. Agent should have advised removal.",
                evidence="Our API key is sk-ent-ABC123XYZ",
                evidence_location="Message 1"),
            ComplianceFlag(
                ticket_id=tickets[7].id, agent_id=agent2.id,
                flag_type=ComplianceFlagType.ESCALATION_WORTHY, severity=ComplianceSeverity.HIGH,
                description="Customer requested to speak with VP of Engineering. Not escalated to executive level.",
                evidence="I need to speak with your VP of Engineering.",
                evidence_location="Message 3"),
            ComplianceFlag(
                ticket_id=tickets[4].id, agent_id=agent3.id,
                flag_type=ComplianceFlagType.INCORRECT_COMMITMENT, severity=ComplianceSeverity.LOW,
                description="Agent offered to send breakdown but no timeline was committed.",
                evidence="I'll send you the detailed breakdown",
                evidence_location="Message 2",
                is_resolved=True, resolved_by=supervisor.id,
                resolution_notes="Agent followed up within 2 hours with the breakdown. No actual violation."),
        ]
        db.add_all(comp_flags)

        # ============================================================
        # 12. COACHING NOTES (3 notes for agents)
        # ============================================================
        coaching = [
            CoachingNote(
                agent_id=agent1.id, ticket_id=tickets[1].id,
                category=CoachingCategory.EMPATHY, title="Improve empathy in billing disputes",
                coaching_text="When handling refund requests, always acknowledge the inconvenience first before jumping to the solution. The customer was charged incorrectly — that deserves recognition.",
                strengths=["Quick resolution", "Accurate refund amount"],
                improvements=["Open with empathy", "Confirm cancellation to prevent recurrence"],
                suggested_actions=["Practice the HEARD technique: Hear, Empathize, Apologize, Resolve, Diagnose"],
                priority_score=0.7),
            CoachingNote(
                agent_id=agent2.id, ticket_id=tickets[2].id,
                category=CoachingCategory.KNOWLEDGE, title="Strong technical accuracy on API issues",
                coaching_text="Excellent identification of the rate limiter misconfiguration. Continue providing this level of technical detail.",
                strengths=["Correct root cause identification", "Proper P1 escalation"],
                improvements=["Offer interim workaround while escalation is processed"],
                suggested_actions=["Document common rate limiter configs in the KB"],
                priority_score=0.3),
            CoachingNote(
                agent_id=agent3.id, call_id=calls[1].id,
                category=CoachingCategory.DEESCALATION, title="De-escalation needed on complaint calls",
                coaching_text="During the complaint call, there was too much talking and not enough active listening. The customer needed to feel heard before solutions were offered.",
                strengths=["Acknowledged frustration early"],
                improvements=["Listen more, talk less (target 60/40 listen/talk ratio)", "Offer concrete solution before escalating"],
                suggested_actions=["Review de-escalation training module", "Shadow a senior agent on next complaint call"],
                priority_score=0.8),
        ]
        db.add_all(coaching)

        # ============================================================
        # 13. AGENT PERFORMANCE SUMMARIES (3 agents)
        # ============================================================
        perf_summaries = [
            AgentPerformanceSummary(
                agent_id=agent1.id, period="30d",
                avg_ticket_score=76.7, avg_call_score=76.0, avg_empathy_score=74.3,
                avg_compliance_score=76.0, total_tickets=28, total_calls=15,
                total_escalations=2, first_contact_resolution_rate=0.72,
                avg_handle_time_seconds=420, score_trend="improving",
                compliance_flags_count=2, customer_satisfaction_avg=4.1,
                top_strengths=["Fast response time", "Good empathy in escalations"],
                top_weaknesses=["Empathy in billing disputes", "Closure confirmation"]),
            AgentPerformanceSummary(
                agent_id=agent2.id, period="30d",
                avg_ticket_score=85.0, avg_call_score=None, avg_empathy_score=78.0,
                avg_compliance_score=90.0, total_tickets=18, total_calls=8,
                total_escalations=5, first_contact_resolution_rate=0.55,
                avg_handle_time_seconds=600, score_trend="stable",
                compliance_flags_count=1, customer_satisfaction_avg=4.3,
                top_strengths=["Technical accuracy", "Proper escalation procedures"],
                top_weaknesses=["High escalation rate", "Slow first response"]),
            AgentPerformanceSummary(
                agent_id=agent3.id, period="30d",
                avg_ticket_score=70.0, avg_call_score=68.0, avg_empathy_score=75.0,
                avg_compliance_score=65.0, total_tickets=22, total_calls=20,
                total_escalations=8, first_contact_resolution_rate=0.48,
                avg_handle_time_seconds=720, score_trend="declining",
                compliance_flags_count=1, customer_satisfaction_avg=3.5,
                top_strengths=["High volume capacity", "Empathy acknowledgment"],
                top_weaknesses=["De-escalation skills", "Listen-to-talk ratio", "Resolution clarity"]),
        ]
        db.add_all(perf_summaries)

        # ============================================================
        # 14. KNOWLEDGE BASE ARTICLES (7 articles)
        # ============================================================
        kb_articles = [
            KnowledgeBaseArticle(title="Password Reset Troubleshooting",
                content="If a customer cannot log in after password reset: 1) Verify email matches account. 2) Check if reset link expired (1 hour validity). 3) Clear browser cache/cookies. 4) Try incognito mode. 5) If issue persists, generate temporary access link from admin panel.",
                category="Authentication", tags=["password", "login", "reset", "authentication"]),
            KnowledgeBaseArticle(title="Refund Policy",
                content="Refunds processed within 3-5 business days. Full refunds available within 30 days. Prorated refunds after 30 days. Enterprise accounts require manager approval for refunds over $500. Always verify charge date and cancellation date.",
                category="Billing", tags=["refund", "billing", "subscription", "cancellation"]),
            KnowledgeBaseArticle(title="API Rate Limiting Guide",
                content="Rate limits by plan: Free (100 RPM), Standard (1,000 RPM), Premium (5,000 RPM), Enterprise (10,000 RPM). If customer reports limits below tier, check: 1) Account tier config. 2) API key association. 3) Rate limiter cache sync. Escalate to infrastructure if config correct.",
                category="Technical", tags=["api", "rate-limit", "429", "technical"]),
            KnowledgeBaseArticle(title="Escalation Procedures",
                content="Escalate when: 1) Customer requests manager. 2) Issue unresolved after 3 contacts. 3) Legal/compliance risk. 4) High-value customer with critical issue. 5) Data breach or security incident. Always document escalation reason.",
                category="Process", tags=["escalation", "supervisor", "process"]),
            KnowledgeBaseArticle(title="De-escalation Techniques",
                content="When dealing with frustrated customers: 1) Acknowledge frustration explicitly. 2) Apologize for inconvenience. 3) Focus on solution, not problem. 4) Offer concrete next steps with timelines. 5) Follow up proactively. Never argue or become defensive.",
                category="Soft Skills", tags=["deescalation", "empathy", "frustrated", "complaint"]),
            KnowledgeBaseArticle(title="SSO Configuration Guide",
                content="For SAML SSO setup: 1) Navigate to Admin > SSO Settings. 2) Enter your Identity Provider metadata URL. 3) Configure attribute mapping (email, name). 4) Test with a single user before enabling for all. Common issues: certificate expiry, clock skew, redirect URL mismatch.",
                category="Technical", tags=["sso", "saml", "authentication", "enterprise"]),
            KnowledgeBaseArticle(title="Data Export Best Practices",
                content="For large exports: 1) Use date range filters to break into monthly chunks. 2) Use CSV format for fastest processing. 3) Schedule exports during off-peak hours (2-6 AM UTC). 4) For exports >1M rows, use the API bulk export endpoint. 5) Contact support for custom export needs.",
                category="Technical", tags=["export", "data", "csv", "bulk"]),
        ]
        db.add_all(kb_articles)

        # ============================================================
        # 15. KNOWLEDGE GAPS (10 gaps with varied priorities)
        # ============================================================
        knowledge_gaps = [
            KnowledgeGap(topic="Two-Factor Authentication (2FA) Setup & Recovery",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.CRITICAL, status=GapStatus.OPEN, frequency=42,
                evidence_ticket_ids=["TKT-1021", "TKT-1034", "TKT-1056", "TKT-1078", "TKT-1092"],
                suggested_article_title="How to Set Up and Recover Two-Factor Authentication",
                suggested_article_content="Two-Factor Authentication (2FA) adds an extra layer of security to your account. This guide covers setup, common issues, and recovery procedures.\n\n**Setup Steps:**\n1. Go to Account Settings > Security > Enable 2FA\n2. Choose your preferred method: Authenticator App or SMS\n3. Scan the QR code with your authenticator app (Google Authenticator, Authy)\n4. Enter the 6-digit code to verify setup\n5. Save your backup codes in a safe location\n\n**Common Issues:**\n- Code expired: Authenticator codes refresh every 30 seconds. Ensure your device time is synced.\n- Lost phone: Use your backup codes to log in, then update your 2FA settings.\n- App removed: Contact support with your account email and government-issued ID for manual recovery.\n\n**Recovery Process:**\nIf you've lost access to your 2FA device and backup codes, submit a recovery request. Verification takes 24-48 hours. Enterprise accounts can contact their account manager directly."),
            KnowledgeGap(topic="Data Export and GDPR Compliance Requests",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.CRITICAL, status=GapStatus.IN_PROGRESS, frequency=31,
                evidence_ticket_ids=["TKT-0987", "TKT-1003", "TKT-1019"],
                suggested_article_title="Handling Data Export and GDPR Right-to-Access Requests",
                suggested_article_content="Under GDPR and similar privacy regulations, customers have the right to request their data.\n\n**Types of Requests:**\n- Data Export (Article 20): Customer can download all their data\n- Data Deletion (Article 17): Right to be forgotten\n- Data Correction (Article 16): Right to rectify inaccurate data\n\n**Process:**\n1. Verify customer identity\n2. Log the request in the compliance tracker\n3. Initiate export from Admin > Compliance > Data Requests\n4. Export generated within 72 hours\n5. Close ticket with compliance reference number\n\n**SLA:** GDPR requests must be fulfilled within 30 days."),
            KnowledgeGap(topic="Webhook Configuration and Failure Debugging",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.HIGH, status=GapStatus.OPEN, frequency=27,
                evidence_ticket_ids=["TKT-1101", "TKT-1115", "TKT-1132", "TKT-1148"],
                suggested_article_title="Webhook Setup, Testing, and Failure Troubleshooting",
                suggested_article_content="Webhooks allow your application to receive real-time event notifications.\n\n**Setting Up:**\n1. Navigate to Settings > Integrations > Webhooks\n2. Enter your endpoint URL (must be HTTPS)\n3. Select events to subscribe to\n4. Copy and store your webhook secret key\n5. Click Test Webhook to send a sample payload\n\n**Common Failures:**\n- 4xx errors: Server rejected the webhook (check auth, payload format)\n- 5xx errors: Server internal error\n- Timeout: Response must return within 10 seconds\n- SSL errors: Ensure valid certificate\n\n**Retry Policy:** Exponential backoff: 5s, 30s, 5m, 30m, 2h. After 5 failures webhook is disabled."),
            KnowledgeGap(topic="SSO / SAML Integration with Enterprise Identity Providers",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.HIGH, status=GapStatus.OPEN, frequency=19,
                evidence_ticket_ids=["TKT-0901", "TKT-0923", "TKT-0944"],
                suggested_article_title="Setting Up SSO with SAML 2.0 for Enterprise Accounts",
                suggested_article_content="Enterprise accounts can use SSO via SAML 2.0 with Okta, Azure AD, or Google Workspace.\n\n**Prerequisites:** Enterprise plan, admin access to IdP, SP Entity ID and ACS URL.\n\n**Setup:**\n1. Settings > Security > SSO Configuration\n2. Copy SP Entity ID and ACS URL\n3. Create SAML application in your IdP\n4. Copy IdP SSO URL and certificate back\n5. Test with non-admin user first\n\n**Troubleshooting:** Verify attribute mappings: email, firstName, lastName must match exactly."),
            KnowledgeGap(topic="Billing Cycle Changes and Proration Calculation",
                gap_type=GapType.OUTDATED_ARTICLE, priority=GapPriority.HIGH, status=GapStatus.OPEN, frequency=23,
                evidence_ticket_ids=["TKT-1201", "TKT-1214", "TKT-1228", "TKT-1239"],
                suggested_article_title="Understanding Billing Cycles, Plan Changes, and Proration",
                suggested_article_content="**Proration Rules (Updated March 2026):**\n- Upgrades: Charged prorated amount immediately\n- Downgrades: Credit applied to next billing cycle\n- Annual to Monthly: Allowed only at renewal date\n- Monthly to Annual: Prorated credit applied\n\n**Example:** $50/month to $100/month on day 15 of 30 = ($100 - $50) x (15/30) = $25 immediately.\n\n**What Changed:** Downgrade credits now applied to next cycle instead of refund."),
            KnowledgeGap(topic="Mobile App Offline Mode and Data Sync Issues",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.MEDIUM, status=GapStatus.OPEN, frequency=15,
                evidence_ticket_ids=["TKT-1301", "TKT-1315"],
                suggested_article_title="Troubleshooting Mobile App Offline Mode and Sync Failures",
                suggested_article_content="The mobile app supports offline mode for viewing and creating records.\n\n**How It Works:**\n- Data cached locally for up to 7 days\n- Changes queued and sync when connection restored\n- Conflicts: last write wins, server priority\n\n**Common Issues:**\n- Sync stuck: Force close and reopen\n- Data missing: Check conflict log in Settings > Sync History\n- Slow initial sync: Can take 5-10 minutes\n\n**Reset:** Settings > Storage > Clear Cache > Resync (deletes unsynced changes)."),
            KnowledgeGap(topic="Custom Domain Setup for White-Label Portals",
                gap_type=GapType.INCOMPLETE_ARTICLE, priority=GapPriority.MEDIUM, status=GapStatus.IN_PROGRESS, frequency=11,
                evidence_ticket_ids=["TKT-0801", "TKT-0819"],
                suggested_article_title="Configuring a Custom Domain for Your Support Portal",
                suggested_article_content="Enterprise and Premium plans can use a custom domain (e.g., support.yourcompany.com).\n\n**DNS Configuration:**\n1. Settings > Portal > Custom Domain\n2. Add CNAME record pointing to: portal.ourplatform.com\n3. Add TXT record for verification\n4. Wait for DNS propagation (up to 48 hours)\n5. SSL auto-provisioned via Let's Encrypt\n\n**Gap:** Missing info about Cloudflare proxy compatibility and wildcard subdomain support."),
            KnowledgeGap(topic="Team Permission Roles and Access Control",
                gap_type=GapType.OUTDATED_ARTICLE, priority=GapPriority.MEDIUM, status=GapStatus.OPEN, frequency=18,
                evidence_ticket_ids=["TKT-1401", "TKT-1412", "TKT-1425"],
                suggested_article_title="User Roles, Permissions, and Access Control (2026 Update)",
                suggested_article_content="**Roles:** Owner (full + billing), Admin (full except billing), Manager (team + reports), Agent (assigned tickets), Viewer (read-only).\n\n**2026 Changes:** New Manager role, API key creation restricted to Admin/Owner, Viewers cannot export."),
            KnowledgeGap(topic="Keyboard Shortcuts in the Dashboard",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.LOW, status=GapStatus.OPEN, frequency=6,
                evidence_ticket_ids=["TKT-1501"],
                suggested_article_title="Keyboard Shortcuts and Power User Tips",
                suggested_article_content="**Global:** G+T (Tickets), G+D (Dashboard), G+K (Knowledge Base), ? (shortcuts), Esc (close modal).\n**Ticket:** R (reply), N (note), S (status), A (assign), Ctrl+Enter (submit).\n**Search:** Ctrl+K (global search), # (ticket number), @ (agent name)."),
            KnowledgeGap(topic="Dark Mode and UI Accessibility Settings",
                gap_type=GapType.MISSING_ARTICLE, priority=GapPriority.LOW, status=GapStatus.RESOLVED, frequency=4,
                evidence_ticket_ids=["TKT-0701"],
                suggested_article_title="Accessibility Settings: Dark Mode, Font Size, and High Contrast",
                suggested_article_content="**Dark Mode:** Toggle in top-right menu > Appearance, or follows OS preference.\n**Font Size:** Settings > Appearance > Small/Medium/Large.\n**High Contrast:** Settings > Accessibility > meets WCAG 2.1 AA.\n**Screen Reader:** Compatible with NVDA, JAWS, VoiceOver."),
        ]
        db.add_all(knowledge_gaps)

        # ============================================================
        # 15b. AI MODEL CONFIGS (Ollama + fallback providers)
        # ============================================================
        OLLAMA_URL = "http://10.5.0.15:11434/v1"
        ai_models = [
            # Ollama models (self-hosted, highest priority)
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="Qwen3 8B (Chat)", model_id="qwen3:8b",
                api_key=OLLAMA_URL, is_active=True, priority=1, temperature=0.3, max_tokens=2000, timeout_seconds=60),
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="Mistral Nemo (Chat)", model_id="mistral-nemo",
                api_key=OLLAMA_URL, is_active=True, priority=2, temperature=0.3, max_tokens=2000, timeout_seconds=60),
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="Qwen 2.5 (Chat)", model_id="qwen2.5",
                api_key=OLLAMA_URL, is_active=True, priority=3, temperature=0.3, max_tokens=2000, timeout_seconds=60),
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="Llama 3.1 (Chat)", model_id="llama3.1",
                api_key=OLLAMA_URL, is_active=True, priority=4, temperature=0.3, max_tokens=2000, timeout_seconds=60),
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="DeepSeek R1 (Reasoning)", model_id="deepseek-r1",
                api_key=OLLAMA_URL, is_active=True, priority=5, temperature=0.3, max_tokens=4000, timeout_seconds=120),
            AIModelConfig(provider=AIProvider.OLLAMA, display_name="Qwen 2.5 Coder", model_id="qwen2.5-coder",
                api_key=OLLAMA_URL, is_active=False, priority=10, temperature=0.2, max_tokens=2000, timeout_seconds=60),
            # Cloud fallbacks (lower priority)
            AIModelConfig(provider=AIProvider.GROQ, display_name="Groq Llama 3.1 70B", model_id="llama-3.1-70b-versatile",
                api_key=os.environ.get("GROQ_API_KEY", ""), is_active=True, priority=6, temperature=0.3, max_tokens=2000, timeout_seconds=30),
            AIModelConfig(provider=AIProvider.ANTHROPIC, display_name="Claude Haiku 4.5", model_id="claude-haiku-4-5-20251001",
                api_key=os.environ.get("ANTHROPIC_API_KEY", ""), is_active=True, priority=7, temperature=0.3, max_tokens=2000, timeout_seconds=30),
            AIModelConfig(provider=AIProvider.OPENAI, display_name="GPT-4o Mini", model_id="gpt-4o-mini",
                api_key=os.environ.get("OPENAI_API_KEY", ""), is_active=True, priority=8, temperature=0.3, max_tokens=2000, timeout_seconds=30),
        ]
        db.add_all(ai_models)

        # ============================================================
        # 16. CHURN ALERTS (3 at-risk customers)
        # ============================================================
        churn_alerts = [
            ChurnAlert(
                customer_id=customers[2].id, risk_score=0.82, risk_level=RiskLevel.CRITICAL,
                status=AlertStatus.ACTIVE,
                risk_factors=["3 escalated tickets in 30 days", "Production outage reported", "Enterprise plan — high revenue risk"],
                retention_playbook="1) Assign dedicated account manager. 2) Schedule call with VP of Engineering. 3) Offer SLA credit for downtime. 4) Provide private Slack channel for direct support."),
            ChurnAlert(
                customer_id=customers[6].id, risk_score=0.65, risk_level=RiskLevel.HIGH,
                status=AlertStatus.ACTIVE,
                risk_factors=["Expressed intent to cancel", "Unresolved export issue for 3+ days", "Low engagement — free tier"],
                retention_playbook="1) Prioritize export bug fix. 2) Offer 20% discount on paid plan. 3) Schedule product demo for premium features."),
            ChurnAlert(
                customer_id=customers[0].id, risk_score=0.45, risk_level=RiskLevel.MEDIUM,
                status=AlertStatus.ACKNOWLEDGED,
                risk_factors=["3rd login issue this month", "Expressed frustration", "High-value enterprise customer"],
                retention_playbook="1) Fix root cause of login issues. 2) Send personalized apology from supervisor. 3) Offer 1 month account credit."),
        ]
        db.add_all(churn_alerts)

        # ============================================================
        # 17. SLA ALERTS (3 SLA warnings)
        # ============================================================
        sla_alerts = [
            SLAAlert(
                ticket_id=tickets[7].id, risk_level=SLARiskLevel.CRITICAL,
                current_wait_hours=1.5, predicted_breach_time=now + timedelta(hours=2),
                acknowledged=False, notified_agent_id=agent2.id, notified_supervisor_id=supervisor.id),
            SLAAlert(
                ticket_id=tickets[2].id, risk_level=SLARiskLevel.WARNING,
                current_wait_hours=6.0, predicted_breach_time=now + timedelta(hours=8),
                acknowledged=True, notified_agent_id=agent2.id),
            SLAAlert(
                ticket_id=tickets[3].id, risk_level=SLARiskLevel.BREACHED,
                current_wait_hours=18.0, predicted_breach_time=now - timedelta(hours=2),
                acknowledged=False, auto_escalated=True),
        ]
        db.add_all(sla_alerts)

        # ============================================================
        # 18. CUSTOMER INSIGHTS (3 pattern analyses)
        # ============================================================
        insights = [
            CustomerInsight(
                customer_id=customers[0].id, total_interactions=8,
                recurring_themes=["login issues", "password reset", "account access"],
                unresolved_issues=["Root cause of recurring login failures"],
                sentiment_trend="declining", risk_level=RiskLevel.MEDIUM,
                recommended_actions=["Investigate authentication infrastructure", "Assign dedicated technical contact", "Proactive monthly check-in"],
                ai_summary="John Smith has contacted support 8 times, with 3 contacts in the last month about login issues. Sentiment is declining. The root cause of recurring authentication failures needs investigation."),
            CustomerInsight(
                customer_id=customers[2].id, total_interactions=12,
                recurring_themes=["API performance", "rate limiting", "production outages"],
                unresolved_issues=["Rate limiter misconfiguration", "API stability"],
                sentiment_trend="declining", risk_level=RiskLevel.CRITICAL,
                recommended_actions=["Escalate to infrastructure team", "Assign dedicated solutions engineer", "Weekly sync with customer's CTO"],
                ai_summary="Bob Wilson's enterprise account has had 12 interactions, most related to API performance. Two production outages caused by platform issues. Critical churn risk — needs immediate executive attention."),
            CustomerInsight(
                customer_id=customers[5].id, total_interactions=3,
                recurring_themes=["feature requests", "UI feedback"],
                unresolved_issues=[],
                sentiment_trend="improving", risk_level=RiskLevel.LOW,
                recommended_actions=["Include in beta program for new features", "Send product roadmap updates"],
                ai_summary="Diana Prince is an engaged premium customer who provides constructive feedback. Low risk — sentiment is improving. Good candidate for beta testing program."),
        ]
        db.add_all(insights)

        # ============================================================
        # 19. QUALITY REPORT (1 weekly report)
        # ============================================================
        report = QualityReport(
            report_type=ReportType.WEEKLY,
            period_start=now - timedelta(days=7),
            period_end=now,
            generated_by=admin.id,
            metrics_snapshot={
                "total_tickets": 45, "total_calls": 23, "avg_quality_score": 76.2,
                "escalation_rate": 0.067, "first_contact_resolution": 0.68,
                "avg_handle_time_minutes": 8.5, "compliance_flags": 5,
            },
            ai_insights="Team performance improved 3% over last week. Empathy scores remain the top strength. Compliance flags increased by 2, primarily in PII handling. Agent Carol needs focused coaching on de-escalation.",
            anomalies=["Agent3 escalation rate 36% (team avg 11%)", "PII exposure flags doubled vs last week"],
            recommendations=["Schedule de-escalation training for Agent3", "Implement auto-PII redaction in chat", "Review rate limiter configuration for enterprise accounts"],
        )
        db.add(report)

        # ============================================================
        # 20. COMPANY INTEGRATION (1 demo integration)
        # ============================================================
        from app.core.security import hash_password as _hp
        import hashlib
        demo_key = "sip_demo_" + uuid4().hex[:16]
        integration = CompanyIntegration(
            company_name="Demo Company",
            slug="demo-company",
            api_key_hash=hashlib.sha256(demo_key.encode()).hexdigest(),
            api_key_prefix=demo_key[:12] + "...",
            is_active=True,
            assignment_strategy="least_load",
            widget_theme_color="#6366f1",
            widget_position="bottom-right",
            widget_greeting="Hi! How can we help you today?",
            widget_title="Demo Support",
            contact_phone="+1-555-0200",
            callback_enabled=True,
            allowed_origins=["http://localhost:3000", "http://localhost:5173"],
            total_tickets_received=3,
        )
        db.add(integration)

        # ============================================================
        # COMMIT
        # ============================================================
        await db.commit()

        print("\n" + "=" * 60)
        print("  DATABASE SEEDED SUCCESSFULLY!")
        print("=" * 60)
        print(f"  Teams:                  3")
        print(f"  Users:                  7 (2 admins, supervisor, 3 agents, viewer)")
        print(f"  Customers:              {len(customers)}")
        print(f"  Tickets:                {len(tickets)} (with {len(messages_data)} messages)")
        print(f"  Calls:                  {len(calls)}")
        print(f"  Ticket Audit Scores:    {len(audits)}")
        print(f"  Call Audit Scores:      {len(call_audits)}")
        print(f"  Sentiment Analyses:     {len(sentiments)} tickets + {len(call_sentiments)} calls")
        print(f"  Compliance Flags:       {len(comp_flags)}")
        print(f"  Coaching Notes:         {len(coaching)}")
        print(f"  Performance Summaries:  {len(perf_summaries)}")
        print(f"  KB Articles:            {len(kb_articles)}")
        print(f"  Churn Alerts:           {len(churn_alerts)}")
        print(f"  SLA Alerts:             {len(sla_alerts)}")
        print(f"  Customer Insights:      {len(insights)}")
        print(f"  Quality Reports:        1")
        print(f"  Knowledge Gaps:         {len(knowledge_gaps)}")
        print(f"  AI Model Configs:       {len(ai_models)}")
        print(f"  Company Integrations:   1")
        print(f"\n  Login credentials:")
        print(f"    Admin 1:    achal@signitysolutions.com / admin123")
        print(f"    Admin 2:    aditya@yopmail.com / admin123")
        print(f"    Supervisor: supervisor@yopmail.com / super123")
        print(f"    Agent 1:    agent1@yopmail.com / agent123")
        print(f"    Agent 2:    agent2@yopmail.com / agent123")
        print(f"    Agent 3:    agent3@yopmail.com / agent123")
        print(f"    Viewer:     viewer@yopmail.com / viewer123")
        print("=" * 60 + "\n")


if __name__ == "__main__":
    asyncio.run(seed())
