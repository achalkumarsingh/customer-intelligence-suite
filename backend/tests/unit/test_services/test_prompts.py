"""
Tests for prompt templates — ensure they are properly formatted.
"""

import pytest
from app.services.ai.prompts import (
    TICKET_AUDIT_SYSTEM, TICKET_AUDIT_USER,
    INTENT_DETECTION_SYSTEM, SENTIMENT_ANALYSIS_SYSTEM,
    COMPLIANCE_CHECK_SYSTEM, COPILOT_DRAFT_SYSTEM,
    CALL_AUDIT_SYSTEM, COACHING_SYSTEM,
    NL_QUERY_SYSTEM, SUMMARY_SYSTEM,
)


class TestPromptTemplates:
    def test_ticket_audit_system_formatters(self):
        """Verify the prompt can be formatted with agent_tier."""
        formatted = TICKET_AUDIT_SYSTEM.format(agent_tier="l1_support")
        assert "l1_support" in formatted
        assert "greeting_score" in formatted
        assert "empathy_score" in formatted

    def test_ticket_audit_user_formatters(self):
        formatted = TICKET_AUDIT_USER.format(
            ticket_number="TKT-001",
            subject="Test Subject",
            channel="email",
            priority="high",
            conversation="Customer: Hello\nAgent: Hi there",
        )
        assert "TKT-001" in formatted
        assert "Test Subject" in formatted

    def test_intent_detection_prompt_structure(self):
        assert "primary_intent" in INTENT_DETECTION_SYSTEM
        assert "escalation_risk" in INTENT_DETECTION_SYSTEM
        assert "sla_breach_risk" in INTENT_DETECTION_SYSTEM

    def test_sentiment_prompt_structure(self):
        assert "frustration" in SENTIMENT_ANALYSIS_SYSTEM
        assert "escalation_likelihood" in SENTIMENT_ANALYSIS_SYSTEM
        assert "agent_empathy_score" in SENTIMENT_ANALYSIS_SYSTEM

    def test_compliance_prompt_structure(self):
        assert "policy_violation" in COMPLIANCE_CHECK_SYSTEM
        assert "pii_exposure" in COMPLIANCE_CHECK_SYSTEM
        assert "severity" in COMPLIANCE_CHECK_SYSTEM

    def test_copilot_draft_prompt(self):
        formatted = COPILOT_DRAFT_SYSTEM.format(tone="empathetic")
        assert "empathetic" in formatted
        assert "draft_text" in formatted

    def test_call_audit_prompt(self):
        formatted = CALL_AUDIT_SYSTEM.format(agent_tier="technical")
        assert "technical" in formatted
        assert "listen_talk_ratio" in formatted
        assert "deescalation" in formatted

    def test_coaching_prompt_structure(self):
        assert "strengths" in COACHING_SYSTEM
        assert "improvements" in COACHING_SYSTEM
        assert "priority_score" in COACHING_SYSTEM

    def test_nl_query_prompt_structure(self):
        assert "resource_type" in NL_QUERY_SYSTEM
        assert "filters" in NL_QUERY_SYSTEM

    def test_summary_prompt(self):
        assert "200 words" in SUMMARY_SYSTEM
