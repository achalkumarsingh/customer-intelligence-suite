"""
Utility functions for ticket operations.
"""

import random
import string
from datetime import datetime, timezone


def generate_ticket_number() -> str:
    """Generate a unique ticket number like TKT-20240115-A3F2."""
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    random_part = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"TKT-{date_part}-{random_part}"


def generate_call_reference() -> str:
    """Generate a unique call reference like CALL-20240115-B7K9."""
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    random_part = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"CALL-{date_part}-{random_part}"
