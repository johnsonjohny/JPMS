# Simple note: This file sets up the SQLite database engine and DB session helper.
import os
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, declarative_base

# ==================================================
# DATABASE PATH
# ==================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "jpms.db")

DATABASE_URL = f"sqlite:///{DB_PATH}"

# ==================================================
# ENGINE
# ==================================================
engine = create_engine(
    DATABASE_URL,
    connect_args={
        "check_same_thread": False,
        "timeout": 30
    },
    pool_pre_ping=True
)

# ==================================================
# ENABLE WAL MODE (🔥 CRITICAL 🔥)
# ==================================================
@event.listens_for(engine, "connect")
def enable_sqlite_wal(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL;")
    cursor.execute("PRAGMA synchronous=NORMAL;")
    cursor.close()

# ==================================================
# SESSION
# ==================================================
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()

# ==================================================
# DEPENDENCY
# ==================================================
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ==================================================
# LIGHTWEIGHT SQLITE MIGRATIONS
# ==================================================
def _ensure_ai_summary_columns():
    if not DATABASE_URL.startswith("sqlite:///"):
        return

    columns = {
        "ai_summary_status": "TEXT NOT NULL DEFAULT 'pending'",
        "ai_summary_bullets": "TEXT",
        "ai_summary_text": "TEXT",
        "ai_summary_updated_at": "DATETIME",
        "ai_summary_error": "TEXT",
    }

    try:
        with engine.connect() as conn:
            existing = [r[1] for r in conn.execute(text("PRAGMA table_info(papers)"))]
            for name, ddl in columns.items():
                if name in existing:
                    continue
                conn.execute(text(f"ALTER TABLE papers ADD COLUMN {name} {ddl}"))
            conn.commit()
    except Exception:
        return


_ensure_ai_summary_columns()


def _ensure_user_columns():
    if not DATABASE_URL.startswith("sqlite:///"):
        return

    columns = {
        "expertise_keywords": "TEXT",
        "profile_picture": "TEXT",
    }

    try:
        with engine.connect() as conn:
            existing = [r[1] for r in conn.execute(text("PRAGMA table_info(users)"))]
            for name, ddl in columns.items():
                if name in existing:
                    continue
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {ddl}"))
            conn.commit()
    except Exception:
        return


_ensure_user_columns()


def _ensure_review_assignment_columns():
    if not DATABASE_URL.startswith("sqlite:///"):
        return

    columns = {
        "invitation_status": "TEXT NOT NULL DEFAULT 'pending'",
        "responded_at": "DATETIME",
        "decline_reason": "TEXT",
    }

    try:
        with engine.connect() as conn:
            existing = [r[1] for r in conn.execute(text("PRAGMA table_info(review_assignments)"))]
            added_invitation_status = "invitation_status" not in existing
            for name, ddl in columns.items():
                if name in existing:
                    continue
                conn.execute(text(f"ALTER TABLE review_assignments ADD COLUMN {name} {ddl}"))
            if added_invitation_status:
                conn.execute(text(
                    "UPDATE review_assignments "
                    "SET invitation_status = 'accepted', responded_at = COALESCE(responded_at, assigned_at)"
                ))
            conn.commit()
    except Exception:
        return


_ensure_review_assignment_columns()

