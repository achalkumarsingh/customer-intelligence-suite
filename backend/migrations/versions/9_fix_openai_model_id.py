"""Fix incorrect OpenAI model ID from gptG-4o-mini to gpt-4o-mini

Revision ID: 9_fix_openai_model_id
Revises: 8_add_ai_model_config
Create Date: 2026-03-02 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '9_fix_openai_model_id'
down_revision = '8_add_ai_model_config'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Fix the incorrect model ID in existing records
    op.execute("""
        UPDATE ai_model_configs
        SET model_id = 'gpt-4o-mini'
        WHERE provider = 'openai' AND model_id = 'gptG-4o-mini'
    """)


def downgrade() -> None:
    # Revert to old (incorrect) model ID if downgrading
    op.execute("""
        UPDATE ai_model_configs
        SET model_id = 'gptG-4o-mini'
        WHERE provider = 'openai' AND model_id = 'gpt-4o-mini'
    """)
