"""add twilio_call_sid to calls

Revision ID: 10_twilio_sid
Revises: 9_fix_openai_model_id
Create Date: 2026-03-20

"""
from alembic import op
import sqlalchemy as sa

revision = "10_twilio_sid"
down_revision = "9_fix_openai_model_id"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "calls",
        sa.Column("twilio_call_sid", sa.String(length=64), nullable=True),
    )
    op.create_index(op.f("ix_calls_twilio_call_sid"), "calls", ["twilio_call_sid"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_calls_twilio_call_sid"), table_name="calls")
    op.drop_column("calls", "twilio_call_sid")
