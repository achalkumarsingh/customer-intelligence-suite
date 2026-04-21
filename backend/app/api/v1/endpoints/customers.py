"""
Customer management endpoints.
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr

from app.core.database import get_db
from app.models.customer import Customer
from app.models.user import User
from app.middleware.auth import get_current_user, require_agent

router = APIRouter(prefix="/customers", tags=["Customers"])


class CustomerCreate(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    company: Optional[str] = None
    account_tier: str = "standard"
    is_high_value: bool = False


class CustomerResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    phone: Optional[str]
    company: Optional[str]
    account_tier: str
    is_high_value: bool
    total_tickets: int
    avg_satisfaction_score: Optional[float]

    model_config = {"from_attributes": True}


@router.post("/", response_model=CustomerResponse, status_code=201)
async def create_customer(
    payload: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Create a new customer."""
    existing = await db.execute(select(Customer).where(Customer.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Customer with this email already exists")

    customer = Customer(**payload.model_dump())
    db.add(customer)
    await db.flush()
    return customer


@router.get("/", response_model=List[CustomerResponse])
async def list_customers(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List customers."""
    result = await db.execute(select(Customer).offset(skip).limit(limit))
    return result.scalars().all()


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get customer by ID."""
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer
