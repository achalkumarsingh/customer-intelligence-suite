-- Run against the SAME database as backend/.env (DATABASE_URL / DB_NAME).
-- Fixes: "Can't locate revision identified by '........'" when that id is not in migrations/versions/.
--
-- psql example (adjust user/host/db):
--   psql -h localhost -U support_admin -d support_intelligence -f scripts/fix_alembic_baseline.sql

UPDATE alembic_version SET version_num = '6185a1695254';

-- Then from backend/:
--   python -m alembic upgrade head
