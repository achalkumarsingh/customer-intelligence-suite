"""Add feature tables: alerts, reports, knowledge_gaps

Revision ID: 7_add_feature_tables
Revises: 6185a1695254
Create Date: 2026-02-20 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '7_add_feature_tables'
down_revision = '6185a1695254'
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
    # Idempotent enum creation. create_table uses create_type=False so SA does not CREATE TYPE twice.
    for stmt in (
        "CREATE TYPE risklevel AS ENUM ('low', 'medium', 'high', 'critical')",
        "CREATE TYPE alertstatus AS ENUM ('active', 'acknowledged', 'resolved')",
        "CREATE TYPE slarisklevel AS ENUM ('warning', 'critical', 'breached')",
        "CREATE TYPE reporttype AS ENUM ('daily', 'weekly', 'monthly')",
        "CREATE TYPE gaptype AS ENUM ('missing_article', 'outdated_article', 'incomplete_article')",
        "CREATE TYPE gapstatus AS ENUM ('open', 'in_progress', 'resolved')",
        "CREATE TYPE gappriority AS ENUM ('low', 'medium', 'high', 'critical')",
    ):
        op.execute(
            text(f"DO $$ BEGIN {stmt}; EXCEPTION WHEN duplicate_object THEN NULL; END $$;")
        )

    risklevel = postgresql.ENUM(
        "low", "medium", "high", "critical", name="risklevel", create_type=False
    )
    alertstatus = postgresql.ENUM(
        "active", "acknowledged", "resolved", name="alertstatus", create_type=False
    )
    slarisklevel = postgresql.ENUM(
        "warning", "critical", "breached", name="slarisklevel", create_type=False
    )
    reporttype = postgresql.ENUM("daily", "weekly", "monthly", name="reporttype", create_type=False)
    gaptype = postgresql.ENUM(
        "missing_article",
        "outdated_article",
        "incomplete_article",
        name="gaptype",
        create_type=False,
    )
    gapstatus = postgresql.ENUM(
        "open", "in_progress", "resolved", name="gapstatus", create_type=False
    )
    gappriority = postgresql.ENUM(
        "low", "medium", "high", "critical", name="gappriority", create_type=False
    )

    bind = op.get_bind()

    # Create churn_alerts table (skip if hybrid DB / partial apply)
    if not _table_exists(bind, "churn_alerts"):
        op.create_table(
            'churn_alerts',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('customer_id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('risk_score', sa.Float(), nullable=False, server_default='0.0'),
            sa.Column('risk_level', risklevel, nullable=False, server_default='low'),
            sa.Column('risk_factors', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('retention_playbook', sa.Text(), nullable=True),
            sa.Column('status', alertstatus, nullable=False, server_default='active'),
            sa.Column('resolved_by', postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ),
            sa.ForeignKeyConstraint(['resolved_by'], ['users.id'], ),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_churn_alerts_customer_id'), 'churn_alerts', ['customer_id'], unique=False)
        op.create_index(op.f('ix_churn_alerts_created_at'), 'churn_alerts', ['created_at'], unique=False)

    # Create sla_alerts table
    if not _table_exists(bind, "sla_alerts"):
        op.create_table(
            'sla_alerts',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('ticket_id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('predicted_breach_time', sa.DateTime(timezone=True), nullable=True),
            sa.Column('current_wait_hours', sa.Float(), nullable=False, server_default='0.0'),
            sa.Column('risk_level', slarisklevel, nullable=False),
            sa.Column('auto_escalated', sa.Boolean(), nullable=False, server_default='false'),
            sa.Column('notified_agent_id', postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column('notified_supervisor_id', postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['ticket_id'], ['tickets.id'], ),
            sa.ForeignKeyConstraint(['notified_agent_id'], ['users.id'], ),
            sa.ForeignKeyConstraint(['notified_supervisor_id'], ['users.id'], ),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_sla_alerts_ticket_id'), 'sla_alerts', ['ticket_id'], unique=False)
        op.create_index(op.f('ix_sla_alerts_created_at'), 'sla_alerts', ['created_at'], unique=False)

    # Create customer_insights table
    if not _table_exists(bind, "customer_insights"):
        op.create_table(
            'customer_insights',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('customer_id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('total_interactions', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('recurring_themes', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('unresolved_issues', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('sentiment_trend', sa.String(20), nullable=True),
            sa.Column('recommended_actions', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('risk_level', risklevel, nullable=False, server_default='low'),
            sa.Column('ai_summary', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('customer_id'),
        )
        op.create_index(op.f('ix_customer_insights_customer_id'), 'customer_insights', ['customer_id'], unique=True)

    # Create quality_reports table
    if not _table_exists(bind, "quality_reports"):
        op.create_table(
            'quality_reports',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('report_type', reporttype, nullable=False),
            sa.Column('period_start', sa.DateTime(timezone=True), nullable=False),
            sa.Column('period_end', sa.DateTime(timezone=True), nullable=False),
            sa.Column('metrics_snapshot', postgresql.JSON(), nullable=False),
            sa.Column('ai_insights', sa.Text(), nullable=True),
            sa.Column('anomalies', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('recommendations', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_quality_reports_created_at'), 'quality_reports', ['created_at'], unique=False)
        op.create_index(op.f('ix_quality_reports_report_type'), 'quality_reports', ['report_type'], unique=False)

    # Create knowledge_gaps table
    if not _table_exists(bind, "knowledge_gaps"):
        op.create_table(
            'knowledge_gaps',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('topic', sa.String(500), nullable=False),
            sa.Column('gap_type', gaptype, nullable=False),
            sa.Column('evidence_ticket_ids', postgresql.JSON(), nullable=False, server_default='[]'),
            sa.Column('frequency', sa.Integer(), nullable=False, server_default='1'),
            sa.Column('suggested_article_title', sa.String(500), nullable=True),
            sa.Column('suggested_article_content', sa.Text(), nullable=True),
            sa.Column('priority', gappriority, nullable=False, server_default='medium'),
            sa.Column('status', gapstatus, nullable=False, server_default='open'),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_knowledge_gaps_topic'), 'knowledge_gaps', ['topic'], unique=False)
        op.create_index(op.f('ix_knowledge_gaps_status'), 'knowledge_gaps', ['status'], unique=False)
        op.create_index(op.f('ix_knowledge_gaps_priority'), 'knowledge_gaps', ['priority'], unique=False)


def downgrade() -> None:
    # Drop tables in reverse order
    op.drop_index(op.f('ix_knowledge_gaps_priority'), table_name='knowledge_gaps')
    op.drop_index(op.f('ix_knowledge_gaps_status'), table_name='knowledge_gaps')
    op.drop_index(op.f('ix_knowledge_gaps_topic'), table_name='knowledge_gaps')
    op.drop_table('knowledge_gaps')

    op.drop_index(op.f('ix_quality_reports_report_type'), table_name='quality_reports')
    op.drop_index(op.f('ix_quality_reports_created_at'), table_name='quality_reports')
    op.drop_table('quality_reports')

    op.drop_index(op.f('ix_customer_insights_customer_id'), table_name='customer_insights')
    op.drop_table('customer_insights')

    op.drop_index(op.f('ix_sla_alerts_created_at'), table_name='sla_alerts')
    op.drop_index(op.f('ix_sla_alerts_ticket_id'), table_name='sla_alerts')
    op.drop_table('sla_alerts')

    op.drop_index(op.f('ix_churn_alerts_created_at'), table_name='churn_alerts')
    op.drop_index(op.f('ix_churn_alerts_customer_id'), table_name='churn_alerts')
    op.drop_table('churn_alerts')

    # Drop enum types (best-effort)
    for tname in (
        "gappriority",
        "gapstatus",
        "gaptype",
        "reporttype",
        "slarisklevel",
        "alertstatus",
        "risklevel",
    ):
        try:
            op.execute(text(f"DROP TYPE IF EXISTS {tname}"))
        except Exception:
            pass
