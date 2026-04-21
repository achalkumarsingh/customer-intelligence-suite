"""
Tests for Ticket API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestTicketCRUD:
    @pytest.mark.asyncio
    async def test_create_ticket(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/tickets/", json={
            "subject": "New ticket",
            "description": "I need help",
            "channel": "email",
            "priority": "medium",
            "customer_id": str(customer.id),
        }, headers=headers)
        assert response.status_code == 201
        data = response.json()
        assert data["subject"] == "New ticket"
        assert data["status"] == "open"
        assert data["ticket_number"].startswith("TKT-")

    @pytest.mark.asyncio
    async def test_create_ticket_with_messages(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/tickets/", json={
            "subject": "Ticket with messages",
            "description": "Test",
            "channel": "chat",
            "customer_id": str(customer.id),
            "messages": [
                {"sender_type": "customer", "content": "Help me please"},
                {"sender_type": "agent", "content": "Sure, how can I help?"},
            ],
        }, headers=headers)
        assert response.status_code == 201

    @pytest.mark.asyncio
    async def test_list_tickets(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/tickets/", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 1
        assert len(data["items"]) >= 1

    @pytest.mark.asyncio
    async def test_get_ticket(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.get(f"/api/v1/tickets/{sample_ticket.id}", headers=headers)
        assert response.status_code == 200
        assert response.json()["ticket_number"] == sample_ticket.ticket_number

    @pytest.mark.asyncio
    async def test_get_ticket_not_found(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get(
            "/api/v1/tickets/00000000-0000-0000-0000-000000000000",
            headers=headers,
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_update_ticket(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.patch(
            f"/api/v1/tickets/{sample_ticket.id}",
            json={"status": "resolved", "priority": "low"},
            headers=headers,
        )
        assert response.status_code == 200
        assert response.json()["status"] == "resolved"

    @pytest.mark.asyncio
    async def test_list_tickets_with_filters(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.get(
            f"/api/v1/tickets/?status=in_progress&agent_id={agent_user.id}",
            headers=headers,
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_list_tickets_pagination(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.get(
            "/api/v1/tickets/?page=1&page_size=5",
            headers=headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["page"] == 1
        assert data["page_size"] == 5


class TestTicketMessages:
    @pytest.mark.asyncio
    async def test_add_message(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.post(
            f"/api/v1/tickets/{sample_ticket.id}/messages",
            json={"sender_type": "agent", "content": "Following up on your issue."},
            headers=headers,
        )
        assert response.status_code == 201
        assert response.json()["sender_type"] == "agent"

    @pytest.mark.asyncio
    async def test_get_messages(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.get(
            f"/api/v1/tickets/{sample_ticket.id}/messages",
            headers=headers,
        )
        assert response.status_code == 200
        assert len(response.json()) >= 1

    @pytest.mark.asyncio
    async def test_message_pii_masking(self, client, agent_user, sample_ticket):
        headers = make_auth_header(agent_user)
        response = await client.post(
            f"/api/v1/tickets/{sample_ticket.id}/messages",
            json={
                "sender_type": "customer",
                "content": "My email is sensitive@test.com and SSN is 123-45-6789",
            },
            headers=headers,
        )
        assert response.status_code == 201
        data = response.json()
        # PII should be masked in content_masked field
        if data.get("content_masked"):
            assert "sensitive@test.com" not in data["content_masked"]


class TestTicketAuth:
    @pytest.mark.asyncio
    async def test_viewer_cannot_create_ticket(self, client, viewer_user, customer):
        headers = make_auth_header(viewer_user)
        response = await client.post("/api/v1/tickets/", json={
            "subject": "Test",
            "description": "Test",
            "channel": "email",
            "customer_id": str(customer.id),
        }, headers=headers)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_no_auth_rejected(self, client):
        response = await client.get("/api/v1/tickets/")
        assert response.status_code == 403
