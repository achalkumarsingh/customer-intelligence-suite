"""
Tests for PII detection and masking.
"""

import pytest
from app.utils.pii_masker import detect_pii, mask_pii, has_pii


class TestPIIDetection:
    def test_detect_email(self):
        text = "Contact me at john@example.com for details."
        findings = detect_pii(text)
        types = [f[0] for f in findings]
        assert "EMAIL_ADDRESS" in types

    def test_detect_phone(self):
        text = "Call me at +1-555-123-4567 please."
        findings = detect_pii(text)
        types = [f[0] for f in findings]
        assert "PHONE_NUMBER" in types

    def test_detect_credit_card(self):
        text = "My card number is 4111-1111-1111-1111."
        findings = detect_pii(text)
        types = [f[0] for f in findings]
        assert "CREDIT_CARD" in types

    def test_detect_ssn(self):
        text = "My SSN is 123-45-6789."
        findings = detect_pii(text)
        types = [f[0] for f in findings]
        assert "US_SSN" in types

    def test_detect_ip(self):
        text = "Server IP is 192.168.1.100."
        findings = detect_pii(text)
        types = [f[0] for f in findings]
        assert "IP_ADDRESS" in types

    def test_no_pii(self):
        text = "This is a normal message with no personal data."
        findings = detect_pii(text)
        assert len(findings) == 0


class TestPIIMasking:
    def test_mask_email(self):
        text = "Email me at john@example.com."
        masked = mask_pii(text)
        assert "john@example.com" not in masked
        assert "[EMAIL_REDACTED]" in masked

    def test_mask_phone(self):
        text = "Call +1-555-123-4567 now."
        masked = mask_pii(text)
        assert "[PHONE_REDACTED]" in masked

    def test_mask_credit_card(self):
        text = "Card: 4111 1111 1111 1111"
        masked = mask_pii(text)
        assert "[CC_REDACTED]" in masked

    def test_mask_multiple_pii(self):
        text = "Email john@test.com, phone 555-123-4567, SSN 123-45-6789."
        masked = mask_pii(text)
        assert "john@test.com" not in masked
        assert "123-45-6789" not in masked

    def test_mask_preserves_non_pii(self):
        text = "Hello John, your order #12345 is confirmed."
        masked = mask_pii(text)
        assert "Hello John" in masked
        assert "order #12345" in masked

    def test_has_pii_true(self):
        assert has_pii("My email is test@example.com") is True

    def test_has_pii_false(self):
        assert has_pii("No personal data here") is False
