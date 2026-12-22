"""Create database tables using SQLAlchemy metadata.

Run this after your Postgres server is running to create all tables.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app.models
from app.core.database import Base, engine


def main() -> None:
    print("Creating tables using DATABASE_URL from app.core.config...")
    Base.metadata.create_all(bind=engine)
    print("Done: tables created (if DB reachable).")


if __name__ == "__main__":
    main()
