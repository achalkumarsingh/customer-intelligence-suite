"""
Auth request/response schemas.
"""

from typing import Optional
from pydantic import BaseModel, EmailStr
from app.models.user import UserRole, AgentTier


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: UserRole = UserRole.AGENT
    agent_tier: Optional[AgentTier] = None
    team_id: Optional[str] = None
