"""
PII Detection & Masking using regex patterns.
Lightweight alternative to Presidio for hackathon speed.
"""

import re
from typing import List, Tuple

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Common PII patterns
PII_PATTERNS = {
    "EMAIL_ADDRESS": re.compile(
        r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    ),
    "PHONE_NUMBER": re.compile(
        r'(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}'
    ),
    "CREDIT_CARD": re.compile(
        r'\b(?:\d{4}[-\s]?){3}\d{4}\b'
    ),
    "US_SSN": re.compile(
        r'\b\d{3}-\d{2}-\d{4}\b'
    ),
    "IP_ADDRESS": re.compile(
        r'\b(?:\d{1,3}\.){3}\d{1,3}\b'
    ),
    "DATE_OF_BIRTH": re.compile(
        r'\b(?:0[1-9]|1[0-2])[/-](?:0[1-9]|[12]\d|3[01])[/-](?:19|20)\d{2}\b'
    ),
}

# Masking replacement map
MASK_MAP = {
    "EMAIL_ADDRESS": "[EMAIL_REDACTED]",
    "PHONE_NUMBER": "[PHONE_REDACTED]",
    "CREDIT_CARD": "[CC_REDACTED]",
    "US_SSN": "[SSN_REDACTED]",
    "IP_ADDRESS": "[IP_REDACTED]",
    "DATE_OF_BIRTH": "[DOB_REDACTED]",
}


def detect_pii(text: str) -> List[Tuple[str, str, int, int]]:
    """Detect PII entities in text.
    Returns list of (entity_type, matched_text, start, end)."""
    if not settings.PII_DETECTION_ENABLED:
        return []

    findings = []
    enabled_entities = settings.pii_entities_list

    for entity_type, pattern in PII_PATTERNS.items():
        if entity_type not in enabled_entities and enabled_entities[0] != "":
            continue
        for match in pattern.finditer(text):
            findings.append((
                entity_type,
                match.group(),
                match.start(),
                match.end(),
            ))

    return findings


def mask_pii(text: str) -> str:
    """Mask all detected PII in text."""
    if not settings.PII_DETECTION_ENABLED:
        return text

    masked = text
    # Process in reverse order to preserve positions
    findings = detect_pii(text)
    findings.sort(key=lambda x: x[2], reverse=True)

    for entity_type, matched, start, end in findings:
        replacement = MASK_MAP.get(entity_type, "[REDACTED]")
        masked = masked[:start] + replacement + masked[end:]

    return masked


def has_pii(text: str) -> bool:
    """Quick check if text contains any PII."""
    return len(detect_pii(text)) > 0
