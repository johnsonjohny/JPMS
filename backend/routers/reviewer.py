# Simple note: Reviewer routes for assigned papers and review submission flow.
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from fastapi.responses import FileResponse
import os

from database import get_db
from models import ReviewAssignment, Review, Paper, User
from security import get_current_user
from schemas import ReviewInvitationResponse, ReviewSubmit

router = APIRouter(prefix="/reviewer", tags=["Reviewer"])

def _normalized_invitation_status(value: str | None) -> str:
    return (value or "pending").strip().lower()


def _ensure_invitation_consistency(db: Session, assignment: ReviewAssignment) -> bool:
    """
    Data repair guard:
    Older resubmission logic could accidentally reset invitation_status to "pending"
    even for reviewers who had already accepted and/or submitted a review.
    If a review exists, we can safely treat the invitation as accepted.
    """
    current = _normalized_invitation_status(getattr(assignment, "invitation_status", None))
    if current != "pending":
        return False

    has_review = (
        db.query(Review.review_id)
        .filter(
            Review.paper_id == assignment.paper_id,
            Review.reviewer_id == assignment.reviewer_id,
        )
        .first()
        is not None
    )
    if not has_review:
        return False

    assignment.invitation_status = "accepted"
    # Keep responded_at as-is; if it was cleared previously we don't have enough
    # information to reconstruct it.
    return True


def _mark_overdue_assignments(assignments):
    now = datetime.utcnow()
    updated = False

    for assignment in assignments:
        if (
            _normalized_invitation_status(assignment.invitation_status) == "accepted"
            and assignment.review_status == "pending"
            and assignment.deadline
            and now > assignment.deadline
        ):
            assignment.review_status = "overdue"
            updated = True

    return updated


def _assignment_payload(assignment, paper):
    return {
        "paper_id": paper.paper_id,
        "title": paper.title,
        "abstract": paper.abstract,
        "keywords": paper.keywords,
        "review_status": assignment.review_status,
        "invitation_status": assignment.invitation_status or "pending",
        "assigned_at": assignment.assigned_at,
        "deadline": assignment.deadline,
        "responded_at": assignment.responded_at,
        "decline_reason": assignment.decline_reason,
        "submitted_at": assignment.submitted_at,
    }


# ================= REVIEWER GUARD =================
def reviewer_only(current_user: User = Depends(get_current_user)):
    if current_user.role != "REVIEWER":
        raise HTTPException(status_code=403, detail="Reviewer only")
    return current_user


# ================= REVIEWER DASHBOARD =================
@router.get("/dashboard")
def reviewer_dashboard(
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    assignments = db.query(ReviewAssignment).filter(
        ReviewAssignment.reviewer_id == reviewer.user_id
    ).all()

    updated = False
    for assignment in assignments:
        if _ensure_invitation_consistency(db, assignment):
            updated = True
    if _mark_overdue_assignments(assignments):
        updated = True
    invitations = 0
    pending = 0
    completed = 0
    overdue = 0

    for assignment in assignments:
        invitation_status = _normalized_invitation_status(assignment.invitation_status)
        review_status = (assignment.review_status or "").lower()

        if invitation_status == "pending":
            invitations += 1
        elif invitation_status == "declined":
            continue
        elif review_status == "completed":
            completed += 1
        elif review_status == "overdue":
            overdue += 1
        else:
            pending += 1

    if updated:
        db.commit()

    return {
        "total_assigned": len(assignments),
        "invitations": invitations,
        "pending": pending,
        "completed": completed,
        "overdue": overdue,
    }


# ================= GET ASSIGNED PAPERS =================
@router.get("/assigned-papers")
def get_assigned_papers(
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    rows = (
        db.query(ReviewAssignment, Paper)
        .join(Paper, ReviewAssignment.paper_id == Paper.paper_id)
        .filter(ReviewAssignment.reviewer_id == reviewer.user_id)
        .all()
    )

    updated = False
    assignments_only = [assignment for assignment, _ in rows]
    for assignment in assignments_only:
        if _ensure_invitation_consistency(db, assignment):
            updated = True
    if _mark_overdue_assignments(assignments_only):
        updated = True
    if updated:
        db.commit()

    return [
        _assignment_payload(assignment, paper)
        for assignment, paper in rows
    ]


# ================= RESPOND TO REVIEW INVITATION =================
@router.post("/assignments/{paper_id}/respond")
def respond_to_assignment(
    paper_id: int,
    data: ReviewInvitationResponse,
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    assignment = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == paper_id,
        ReviewAssignment.reviewer_id == reviewer.user_id
    ).first()

    if not assignment:
        raise HTTPException(status_code=404, detail="Paper not assigned")

    if _normalized_invitation_status(assignment.invitation_status) != "pending":
        raise HTTPException(status_code=400, detail="Invitation already answered")

    now = datetime.utcnow()
    if data.decision == "accept":
        assignment.invitation_status = "accepted"
        assignment.responded_at = now
        assignment.decline_reason = None
        assignment.review_status = "pending"

        paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
        if paper:
            paper.status = "under_review"
    else:
        reason = (data.reason or "").strip()
        assignment.invitation_status = "declined"
        assignment.responded_at = now
        assignment.decline_reason = reason[:255] if reason else None

    db.commit()
    return {"message": f"Invitation {assignment.invitation_status}"}


# ================= VIEW ASSIGNED PAPER =================
@router.get("/view-paper/{paper_id}")
def view_assigned_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    assignment = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == paper_id,
        ReviewAssignment.reviewer_id == reviewer.user_id
    ).first()

    if not assignment:
        raise HTTPException(status_code=403, detail="Not assigned")

    updated = _ensure_invitation_consistency(db, assignment)

    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    can_open_file = _normalized_invitation_status(assignment.invitation_status) == "accepted"
    if updated:
        db.commit()
    return {
        "paper_id": paper.paper_id,
        "title": paper.title,
        "abstract": paper.abstract,
        "keywords": paper.keywords,
        "review_status": assignment.review_status,
        "invitation_status": assignment.invitation_status or "pending",
        "assigned_at": assignment.assigned_at,
        "deadline": assignment.deadline,
        "responded_at": assignment.responded_at,
        "decline_reason": assignment.decline_reason,
        "submitted_at": assignment.submitted_at,
        "file_available": can_open_file and bool(paper.pdf_path and os.path.exists(paper.pdf_path)),
    }


# ================= SUBMIT / EDIT REVIEW =================
@router.post("/submit-review")
def submit_review(
    data: ReviewSubmit,
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    assignment = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == data.paper_id,
        ReviewAssignment.reviewer_id == reviewer.user_id
    ).first()

    if not assignment:
        raise HTTPException(status_code=404, detail="Paper not assigned")

    if _ensure_invitation_consistency(db, assignment):
        db.commit()
    if _normalized_invitation_status(assignment.invitation_status) != "accepted":
        raise HTTPException(status_code=403, detail="Accept the review invitation before submitting feedback")

    # Enforce hard deadline lock for both review submit and edit.
    if assignment.deadline and datetime.utcnow() >= assignment.deadline:
        assignment.review_status = "overdue"
        db.commit()
        raise HTTPException(
            status_code=403,
            detail="Deadline passed. Review submission closed."
        )

    review = db.query(Review).filter(
        Review.paper_id == data.paper_id,
        Review.reviewer_id == reviewer.user_id
    ).first()

    if review:
        review.comments = data.comments
        review.recommendation = data.recommendation
        review.total_score = data.total_score
        review.scores = data.scores
        review.reviewed_at = datetime.utcnow()
    else:
        review = Review(
            paper_id=data.paper_id,
            reviewer_id=reviewer.user_id,
            comments=data.comments,
            recommendation=data.recommendation,
            total_score=data.total_score,
            scores=data.scores,
            reviewed_at=datetime.utcnow()
        )
        db.add(review)

    assignment.review_status = "completed"
    assignment.submitted_at = datetime.utcnow()

    db.commit()
    return {"message": "Review submitted successfully"}


# ================= VIEW MY REVIEW =================
@router.get("/my-review/{paper_id}")
def view_my_review(
    paper_id: int,
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    review = db.query(Review).filter(
        Review.paper_id == paper_id,
        Review.reviewer_id == reviewer.user_id
    ).first()

    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    return {
        "paper_id": review.paper_id,
        "comments": review.comments,
        "recommendation": review.recommendation,
        "scores": review.scores,
        "total_score": review.total_score,
        "submitted_at": review.reviewed_at,
    }


# ================= REVIEW HISTORY =================
@router.get("/review-history")
def review_history(
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    rows = (
        db.query(Review, Paper)
        .join(Paper, Review.paper_id == Paper.paper_id)
        .filter(Review.reviewer_id == reviewer.user_id)
        .order_by(Review.reviewed_at.desc())
        .all()
    )

    return [
        {
            "paper_id": paper.paper_id,
            "title": paper.title,
            "recommendation": review.recommendation,
            "total_score": review.total_score,
            "submitted_at": review.reviewed_at,
        }
        for review, paper in rows
    ]


# ================= DOWNLOAD PAPER PDF =================
@router.get("/download-paper/{paper_id}")
def download_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    reviewer: User = Depends(reviewer_only)
):
    assignment = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == paper_id,
        ReviewAssignment.reviewer_id == reviewer.user_id
    ).first()

    if not assignment:
        raise HTTPException(status_code=403, detail="Not assigned")

    if _ensure_invitation_consistency(db, assignment):
        db.commit()
    if _normalized_invitation_status(assignment.invitation_status) != "accepted":
        raise HTTPException(status_code=403, detail="Accept the review invitation before downloading the paper")

    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()

    if not paper or not paper.pdf_path or not os.path.exists(paper.pdf_path):
        raise HTTPException(status_code=404, detail="PDF not found")

    return FileResponse(
        paper.pdf_path,
        media_type="application/pdf",
        filename=os.path.basename(paper.pdf_path)
    )
