"""
Tests for Customer model.
"""

import pytest
from app.models.customer import Customer


class TestCustomerModel:
    @pytest.mark.asyncio
    async def test_create_customer(self, db_session):
        customer = Customer(
            email="test_cust@example.com",
            full_name="Test Customer",
            phone="+1-555-0001",
            company="Test Corp",
            account_tier="enterprise",
            is_high_value=True,
            lifetime_value=25000.0,
        )
        db_session.add(customer)
        await db_session.flush()

        assert customer.id is not None
        assert customer.account_tier == "enterprise"
        assert customer.is_high_value is True
        assert customer.total_tickets == 0

    @pytest.mark.asyncio
    async def test_customer_defaults(self, db_session):
        customer = Customer(
            email="default@example.com",
            full_name="Default Customer",
        )
        db_session.add(customer)
        await db_session.flush()

        assert customer.account_tier == "standard"
        assert customer.is_high_value is False
        assert customer.lifetime_value == 0.0
        assert customer.total_tickets == 0

    @pytest.mark.asyncio
    async def test_customer_fixture(self, customer):
        assert customer.email == "customer@test.com"
        assert customer.is_high_value is True
        assert customer.account_tier == "premium"
