"""
Tests for middleware — rate limiting and auth.
"""

import pytest
from app.middleware.rate_limit import RateLimiter


class TestRateLimiter:
    def test_allows_under_limit(self):
        limiter = RateLimiter(requests_per_minute=5)
        for _ in range(5):
            assert limiter.check("client1") is True

    def test_blocks_over_limit(self):
        limiter = RateLimiter(requests_per_minute=3)
        for _ in range(3):
            limiter.check("client2")
        assert limiter.check("client2") is False

    def test_separate_clients(self):
        limiter = RateLimiter(requests_per_minute=2)
        limiter.check("clientA")
        limiter.check("clientA")
        # clientA is at limit, but clientB should be fine
        assert limiter.check("clientA") is False
        assert limiter.check("clientB") is True

    def test_high_limit(self):
        limiter = RateLimiter(requests_per_minute=1000)
        for _ in range(500):
            assert limiter.check("high") is True
