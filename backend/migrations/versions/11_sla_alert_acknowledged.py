"""Add acknowledged flag to sla_alerts

Revision ID: 11_sla_ack
Revises: 10_twilio_sid
Create Date: 2026-03-20

"""
from alembic import op
import sqlalchemy as sa

revision = "11_sla_ack"
down_revision = "10_twilio_sid"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "sla_alerts",
        sa.Column("acknowledged", sa.Boolean(), nullable=False, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("sla_alerts", "acknowledged")
