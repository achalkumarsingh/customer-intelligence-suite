"""
Tests for ticket utility functions.
"""

import pytest
from app.utils.ticket_utils import generate_ticket_number, generate_call_reference


class TestTicketUtils:
    def test_ticket_number_format(self):
        number = generate_ticket_number()
        assert number.startswith("TKT-")
        parts = number.split("-")
        assert len(parts) == 3
        assert len(parts[1]) == 8  # Date part YYYYMMDD
        assert len(parts[2]) == 4  # Random part

    def test_unique_ticket_numbers(self):
        numbers = {generate_ticket_number() for _ in range(100)}
        assert len(numbers) == 100  # All unique

    def test_call_reference_format(self):
        ref = generate_call_reference()
        assert ref.startswith("CALL-")
        parts = ref.split("-")
        assert len(parts) == 3
        assert len(parts[1]) == 8
        assert len(parts[2]) == 4

    def test_unique_call_references(self):
        refs = {generate_call_reference() for _ in range(100)}
        assert len(refs) == 100
