"""Add AI model configuration table for multi-model orchestration

Revision ID: 8_add_ai_model_config
Revises: 7_add_feature_tables
Create Date: 2026-03-02 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '8_add_ai_model_config'
down_revision = '7_add_feature_tables'
branch_labels = None
depends_on = None


def _table_exists(bind, table_name: str) -> bool:
    r = bind.execute(
        text(
            "SELECT 1 FROM information_schema.tables "
            "WHERE table_schema = 'public' AND table_name = :t"
        ),
        {"t": table_name},
    )
    return r.scalar() is not None


def upgrade() -> None:
    bind = op.get_bind()
    op.execute(
        text(
            "DO $$ BEGIN CREATE TYPE aiprovider AS ENUM "
            "('anthropic', 'openai', 'groq', 'ollama'); "
            "EXCEPTION WHEN duplicate_object THEN NULL; END $$;"
        )
    )
    aiprovider = postgresql.ENUM(
        "anthropic", "openai", "groq", "ollama", name="aiprovider", create_type=False
    )

    if not _table_exists(bind, "ai_model_configs"):
        op.create_table(
            'ai_model_configs',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False, server_default=sa.text("gen_random_uuid()")),
            sa.Column('provider', aiprovider, nullable=False),
            sa.Column('display_name', sa.String(length=120), nullable=False),
            sa.Column('model_id', sa.String(length=120), nullable=False),
            sa.Column('api_key', sa.Text(), nullable=True),
            sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
            sa.Column('priority', sa.Integer(), nullable=False, server_default=sa.text('1')),
            sa.Column('temperature', sa.Float(), nullable=False, server_default=sa.text('0.3')),
            sa.Column('max_tokens', sa.Integer(), nullable=False, server_default=sa.text('2000')),
            sa.Column('timeout_seconds', sa.Integer(), nullable=False, server_default=sa.text('30')),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index(op.f('ix_ai_model_configs_provider'), 'ai_model_configs', ['provider'], unique=False)
        op.create_index(op.f('ix_ai_model_configs_is_active'), 'ai_model_configs', ['is_active'], unique=False)

    n = bind.execute(text("SELECT COUNT(*) FROM ai_model_configs")).scalar()
    if n == 0:
        op.execute(
            text(
                """
        INSERT INTO ai_model_configs (id, provider, display_name, model_id, priority, is_active)
        VALUES
            (gen_random_uuid(), 'anthropic', 'Claude Haiku', 'claude-haiku-4-5-20251001', 1, true),
            (gen_random_uuid(), 'openai', 'GPT-4o Mini', 'gpt-4o-mini', 2, true)
        """
            )
        )


def downgrade() -> None:
    op.drop_index(op.f('ix_ai_model_configs_is_active'), table_name='ai_model_configs')
    op.drop_index(op.f('ix_ai_model_configs_provider'), table_name='ai_model_configs')
    op.drop_table('ai_model_configs')
    op.execute(text("DROP TYPE IF EXISTS aiprovider"))
