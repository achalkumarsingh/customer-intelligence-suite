"""
Reset alembic_version when the DB points at a revision missing from this repo
(e.g. "Can't locate revision identified by '........'").

Run FROM the backend directory with your venv active:

    cd backend
    source venv/bin/activate   # or .venv
    python scripts/fix_alembic_baseline.py

(When you run a *file* with `python scripts/...py`, Python puts `scripts/`
on sys.path first — not the `backend/` folder — so `import app` fails unless
we add the backend root; this script does that automatically.)

Then:

    python -m alembic upgrade head

This sets version_num to the first revision in this project (6185a1695254).
If tables were already created by old migrations, upgrade may error — then
drop/recreate the database and run upgrade head only.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Backend root = parent of scripts/ (so `import app` works like `python -m alembic` from backend/)
_BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from sqlalchemy import create_engine, text

from app.core.config import settings

BASELINE = "6185a1695254"


def main() -> None:
    engine = create_engine(settings.DATABASE_URL_SYNC)
    with engine.connect() as conn:
        row = conn.execute(text("SELECT version_num FROM alembic_version")).fetchone()
        if row:
            print(f"Current alembic_version: {row[0]}")
        else:
            print("alembic_version is empty")

    with engine.begin() as conn:
        # Single-ROW table in standard Alembic
        r = conn.execute(
            text("UPDATE alembic_version SET version_num = :v"),
            {"v": BASELINE},
        )
        if r.rowcount == 0:
            conn.execute(
                text("INSERT INTO alembic_version (version_num) VALUES (:v)"),
                {"v": BASELINE},
            )
            print(f"Inserted alembic_version = {BASELINE}")
        else:
            print(f"Updated alembic_version -> {BASELINE}")

    print("\nNext:  python -m alembic upgrade head")


if __name__ == "__main__":
    main()
