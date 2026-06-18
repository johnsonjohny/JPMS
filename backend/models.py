# Simple note: This file defines database tables and relationships for the app.
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    Text,
    ForeignKey,
    DateTime,
    Enum as SAEnum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from datetime import datetime
from sqlalchemy.types import JSON
from database import Base
import enum

# ================= ENUMS =================

class PaperStatus(enum.Enum):
    pending = "pending"
    submitted = "submitted"
    under_review = "under_review"
    revise = "revise"
    resubmitted = "resubmitted"
    accepted = "accepted"
    rejected = "rejected"


# ================= USERS =================

class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)

    password_hash = Column(String, nullable=False)

    # KEEP AS STRING (SAFE FOR DASHBOARD)
    role = Column(String, default="AUTHOR")

    # Comma-separated expertise keywords for reviewer matching
    expertise_keywords = Column(String(255), nullable=True)
    # Data URL for user-selected profile picture
    profile_picture = Column(Text, nullable=True)

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ================= PAPERS =================

class Paper(Base):
    __tablename__ = "papers"

    paper_id = Column(Integer, primary_key=True)
    author_id = Column(Integer, ForeignKey("users.user_id"))

    title = Column(String(255), nullable=False)
    abstract = Column(Text, nullable=False)
    keywords = Column(String(255))
    pdf_path = Column(String(255), nullable=False)

    # ENUM HERE IS SAFE
    status = Column(
        SAEnum(
            PaperStatus,
            values_callable=lambda x: [e.value for e in x],
            native_enum=False
        ),
        default=PaperStatus.pending.value,
        nullable=False
    )

    submitted_at = Column(DateTime, default=datetime.utcnow)

    author = relationship("User")
    authors = relationship("PaperAuthor", back_populates="paper", cascade="all, delete-orphan")

    # AI summary for admin quick-read
    ai_summary_status = Column(String, default="pending", nullable=False)
    ai_summary_bullets = Column(JSON, nullable=True)
    ai_summary_text = Column(Text, nullable=True)
    ai_summary_updated_at = Column(DateTime, nullable=True)
    ai_summary_error = Column(Text, nullable=True)


class PaperAuthor(Base):
    __tablename__ = "paper_authors"

    id = Column(Integer, primary_key=True, index=True)
    paper_id = Column(Integer, ForeignKey("papers.paper_id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    author_order = Column(Integer, nullable=False, default=1)
    is_primary = Column(Boolean, default=False, nullable=False)

    paper = relationship("Paper", back_populates="authors")


# ================= REVIEW ASSIGNMENTS =================

class ReviewAssignment(Base):
    __tablename__ = "review_assignments"

    assignment_id = Column(Integer, primary_key=True, index=True)
    paper_id = Column(Integer, ForeignKey("papers.paper_id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)

    # IMPORTANT: KEEP AS STRING
    # allowed values: pending | completed | overdue
    review_status = Column(String, default="pending", nullable=False)
    # Invitation response is tracked separately from the review work itself.
    invitation_status = Column(String, default="pending", nullable=False)

    assigned_at = Column(DateTime, default=datetime.utcnow)
    deadline = Column(DateTime, nullable=True)
    responded_at = Column(DateTime, nullable=True)
    decline_reason = Column(String(255), nullable=True)
    submitted_at = Column(DateTime, nullable=True)

    paper = relationship("Paper")
    reviewer = relationship("User")


# ================= REVIEWS =================

class Review(Base):
    __tablename__ = "reviews"

    review_id = Column(Integer, primary_key=True, index=True)
    paper_id = Column(Integer, ForeignKey("papers.paper_id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)

    comments = Column(Text, nullable=False)
    recommendation = Column(String, nullable=False)

    total_score = Column(Integer, nullable=False)
    scores = Column(JSON, nullable=False)

    reviewed_at = Column(DateTime, default=datetime.utcnow)

    paper = relationship("Paper")
    reviewer = relationship("User")


# ================= EDITOR DECISIONS =================

class EditorDecision(Base):
    __tablename__ = "editor_decisions"

    decision_id = Column(Integer, primary_key=True, index=True)
    paper_id = Column(
        Integer,
        ForeignKey("papers.paper_id")
    )
    editor_id = Column(Integer, ForeignKey("users.user_id"))

    final_decision = Column(String)
    decision_note = Column(String)
    decided_at = Column(DateTime, default=datetime.utcnow)

    paper = relationship("Paper")
    editor = relationship("User")

