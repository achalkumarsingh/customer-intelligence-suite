"""
Database setup script — creates the PostgreSQL database and user.
Run this before starting the application.

Usage: python -m scripts.setup_db
"""

import subprocess
import sys


def setup_database():
    """Create database and user using psql commands."""
    commands = [
        "CREATE USER support_admin WITH PASSWORD 'support_secret_2024';",
        "CREATE DATABASE support_intelligence OWNER support_admin;",
        "GRANT ALL PRIVILEGES ON DATABASE support_intelligence TO support_admin;",
    ]

    print("=" * 60)
    print("Support Intelligence Platform - Database Setup")
    print("=" * 60)
    print()
    print("Run the following SQL commands in your PostgreSQL shell (psql):")
    print()
    for cmd in commands:
        print(f"  {cmd}")
    print()
    print("Or run them automatically with:")
    print()
    print('  psql -U postgres -c "CREATE USER support_admin WITH PASSWORD \'support_secret_2024\';"')
    print('  psql -U postgres -c "CREATE DATABASE support_intelligence OWNER support_admin;"')
    print('  psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE support_intelligence TO support_admin;"')
    print()
    print("After creating the database:")
    print("  1. Run: python -m scripts.seed_data    (populate sample data)")
    print("  2. Run: uvicorn app.main:app --reload   (start the server)")
    print()


if __name__ == "__main__":
    setup_database()
