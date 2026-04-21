"""
Tests for Customer API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestCustomerEndpoints:
    @pytest.mark.asyncio
    async def test_create_customer(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/customers/", json={
            "email": "newcustomer@example.com",
            "full_name": "New Customer",
            "phone": "+1-555-9999",
            "company": "Test Inc",
            "account_tier": "premium",
        }, headers=headers)
        assert response.status_code == 201
        data = response.json()
        assert data["email"] == "newcustomer@example.com"
        assert data["account_tier"] == "premium"

    @pytest.mark.asyncio
    async def test_create_duplicate_customer(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/customers/", json={
            "email": customer.email,
            "full_name": "Duplicate",
        }, headers=headers)
        assert response.status_code == 400

    @pytest.mark.asyncio
    async def test_list_customers(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/customers/", headers=headers)
        assert response.status_code == 200
        assert len(response.json()) >= 1

    @pytest.mark.asyncio
    async def test_get_customer(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.get(f"/api/v1/customers/{customer.id}", headers=headers)
        assert response.status_code == 200
        assert response.json()["full_name"] == customer.full_name

    @pytest.mark.asyncio
    async def test_get_customer_not_found(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get(
            "/api/v1/customers/00000000-0000-0000-0000-000000000000",
            headers=headers,
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_viewer_cannot_create_customer(self, client, viewer_user):
        headers = make_auth_header(viewer_user)
        response = await client.post("/api/v1/customers/", json={
            "email": "viewer@test.com",
            "full_name": "Viewer Customer",
        }, headers=headers)
        assert response.status_code == 403
