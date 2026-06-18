# Simple note: This file defines request and response data shapes using Pydantic.
from datetime import datetime
from typing import Optional, List, Literal, Dict
from pydantic import BaseModel, EmailStr


# ==================================================
# USER SCHEMAS
# ==================================================

class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    role: Literal["AUTHOR", "REVIEWER", "ADMIN"]
    expertise_keywords: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    old_password: str
    new_password: str


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: EmailStr
    role: str
    expertise_keywords: Optional[str] = None
    profile_picture: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ==================================================
# PROFILE UPDATE
# ==================================================

class UpdateProfile(BaseModel):
    full_name: Optional[str] = None
    password: Optional[str] = None
    expertise_keywords: Optional[str] = None
    profile_picture: Optional[str] = None


# ==================================================
# PAPER SCHEMAS
# ==================================================

class PaperCreate(BaseModel):
    title: str
    abstract: str
    keywords: str


class PaperResponse(BaseModel):
    paper_id: int
    author_id: int
    title: str
    abstract: str
    keywords: str
    status: str
    submitted_at: datetime

    class Config:
        from_attributes = True


# ==================================================
# REVIEW ASSIGNMENT (ADMIN → REVIEWER)
# ==================================================

class AssignReviewersWithDeadline(BaseModel):
    paper_id: int
    reviewer_ids: List[int]
    deadline: datetime


class ReviewAssignmentResponse(BaseModel):
    assignment_id: int
    paper_id: int
    reviewer_id: int
    review_status: str
    invitation_status: str
    assigned_at: datetime
    deadline: Optional[datetime] = None
    responded_at: Optional[datetime] = None
    decline_reason: Optional[str] = None
    submitted_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ReviewInvitationResponse(BaseModel):
    decision: Literal["accept", "decline"]
    reason: Optional[str] = None


# ==================================================
# REVIEW SUBMISSION (REVIEWER)
# ==================================================

class ReviewSubmit(BaseModel):
    paper_id: int
    comments: str
    recommendation: Literal["accept", "revise", "reject"]
    total_score: int
    scores: Dict[str, int]


class ReviewResponse(BaseModel):
    review_id: int
    paper_id: int
    reviewer_id: int
    comments: str
    recommendation: str
    total_score: int
    scores: Dict[str, int]
    reviewed_at: datetime

    class Config:
        from_attributes = True


# ==================================================
# EDITOR FINAL DECISION (ADMIN)
# ==================================================

class DecisionCreate(BaseModel):
    paper_id: int
    decision: Literal["accepted", "rejected"]
    note: Optional[str] = None


class DecisionResponse(BaseModel):
    decision_id: int
    paper_id: int
    editor_id: int
    final_decision: str
    decision_note: Optional[str]
    decided_at: datetime

    class Config:
        from_attributes = True


# ==================================================
# AUTHOR VIEW – DECISION HISTORY
# ==================================================

class DecisionOut(BaseModel):
    final_decision: str
    decision_note: Optional[str]
    editor_name: str
    decided_at: datetime

