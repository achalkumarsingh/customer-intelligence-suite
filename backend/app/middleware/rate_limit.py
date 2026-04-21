"""
Simple in-memory rate limiter for API endpoints.
In production, use Redis-backed rate limiting.
"""

import time
from collections import defaultdict
from typing import Dict, Tuple

from fastapi import HTTPException, Request, status


class RateLimiter:
    """Token bucket rate limiter."""

    def __init__(self, requests_per_minute: int = 60):
        self.rpm = requests_per_minute
        self.requests: Dict[str, list] = defaultdict(list)

    def check(self, key: str) -> bool:
        """Check if request is allowed. Raises 429 if not."""
        now = time.time()
        window_start = now - 60

        # Clean old entries
        self.requests[key] = [t for t in self.requests[key] if t > window_start]

        if len(self.requests[key]) >= self.rpm:
            return False

        self.requests[key].append(now)
        return True


# Global limiter instance
rate_limiter = RateLimiter(requests_per_minute=120)


async def check_rate_limit(request: Request):
    """FastAPI dependency for rate limiting."""
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Try again later.",
        )
