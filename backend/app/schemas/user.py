"""
User schemas for API input/output.
"""

from typing import Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr
from app.models.user import UserRole, AgentTier


class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole
    agent_tier: Optional[AgentTier] = None
    team_id: Optional[UUID] = None
    is_active: bool = True


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[UserRole] = None
    agent_tier: Optional[AgentTier] = None
    team_id: Optional[UUID] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    supervisor_id: Optional[UUID] = None


class TeamResponse(BaseModel):
    id: UUID
    name: str
    description: Optional[str]
    supervisor_id: Optional[UUID]
    created_at: datetime

    model_config = {"from_attributes": True}
