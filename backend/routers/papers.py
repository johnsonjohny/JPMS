# Simple note: Paper routes for submission, listing, updates, and file access.
import os
import re
import shutil
import uuid  # Added for secure filenames
import json
from datetime import datetime
from typing import List

from fastapi import (
    APIRouter,
    Depends,
    UploadFile,
    File,
    Form,
    HTTPException,
    BackgroundTasks
)
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi.responses import FileResponse

from database import get_db
from models import Paper, PaperAuthor, Review, ReviewAssignment, EditorDecision, User
from security import get_current_user
from services.ai_summary import generate_ai_summary_for_paper

router = APIRouter(prefix="/papers", tags=["Papers"])

# =====================================================
# FILE STORAGE CONFIG
# =====================================================
UPLOAD_DIR = "uploaded_papers"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# =====================================================
# 1. SUBMIT PAPER (SECURED)
# =====================================================
@router.post("/submit")
def submit_paper(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    abstract: str = Form(...),
    keywords: str = Form(...),
    author_name: str = Form(""),
    co_authors: str = Form("[]"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "AUTHOR":
        raise HTTPException(status_code=403, detail="Only authors can submit papers")

    # ✅ SECURITY 1: Validate File Type
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    # ✅ SECURITY 2: Generate Unique Filename
    # Prevents file overwrites and path traversal attacks
    file_extension = ".pdf"
    unique_filename = f"{uuid.uuid4()}{file_extension}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Could not save file")
    primary_author_name = (author_name or current_user.full_name or "").strip()
    if not primary_author_name:
        raise HTTPException(status_code=400, detail="Primary author name is required.")

    try:
        parsed_co_authors = json.loads(co_authors or "[]")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid co_authors payload.")

    if not isinstance(parsed_co_authors, list):
        raise HTTPException(status_code=400, detail="co_authors must be a JSON array.")

    abstract_word_count = len([w for w in re.split(r"\s+", (abstract or "").strip()) if w])
    if abstract_word_count == 0:
        raise HTTPException(status_code=400, detail="Abstract is required.")
    if abstract_word_count > 300:
        raise HTTPException(status_code=400, detail="Abstract can have maximum 300 words.")

    parsed_keywords = [
        k.strip()
        for k in re.split(r"[,;\n]+", (keywords or ""))
        if k.strip()
    ]
    if len(parsed_keywords) == 0:
        raise HTTPException(status_code=400, detail="At least 1 keyword is required.")
    if len(parsed_keywords) > 7:
        raise HTTPException(status_code=400, detail="Maximum 7 keywords allowed.")
    normalized_keywords = ", ".join(parsed_keywords)

    cleaned_co_authors = []
    for item in parsed_co_authors:
        if isinstance(item, str):
            name = item.strip()
            if name:
                cleaned_co_authors.append(name)

    seen = {primary_author_name.lower()}
    unique_co_authors = []
    for name in cleaned_co_authors:
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        unique_co_authors.append(name)

    paper = Paper(
        title=title,
        abstract=abstract,
        keywords=normalized_keywords,
        pdf_path=file_path, # Saving the secure path
        author_id=current_user.user_id,
        status="submitted", # Changed from 'pending' to standard 'submitted'
        submitted_at=datetime.utcnow(),
        ai_summary_status="pending",
        ai_summary_bullets=None,
        ai_summary_text=None,
        ai_summary_updated_at=None,
        ai_summary_error=None
    )

    db.add(paper)
    db.flush()

    db.add(
        PaperAuthor(
            paper_id=paper.paper_id,
            name=primary_author_name,
            author_order=1,
            is_primary=True
        )
    )

    for idx, name in enumerate(unique_co_authors, start=2):
        db.add(
            PaperAuthor(
                paper_id=paper.paper_id,
                name=name,
                author_order=idx,
                is_primary=False
            )
        )

    db.commit()
    db.refresh(paper)

    background_tasks.add_task(generate_ai_summary_for_paper, paper.paper_id)

    return {
        "message": "Paper submitted successfully",
        "paper_id": paper.paper_id
    }

# =====================================================
# 2. VIEW MY PAPERS
# =====================================================
@router.get("/my")
def get_my_papers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "AUTHOR":
        raise HTTPException(status_code=403, detail="Unauthorized")

    papers = (
        db.query(Paper)
        .filter(Paper.author_id == current_user.user_id)
        .order_by(Paper.submitted_at.desc())
        .all()
    )

    result = []
    for paper in papers:
        paper_authors = (
            db.query(PaperAuthor)
            .filter(PaperAuthor.paper_id == paper.paper_id)
            .order_by(PaperAuthor.author_order.asc())
            .all()
        )
        submitted_authors = [
            {
                "name": pa.name,
                "author_order": pa.author_order,
                "is_primary": pa.is_primary,
            }
            for pa in paper_authors
        ]
        status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)

        result.append({
            "paper_id": paper.paper_id,
            "author_id": paper.author_id,
            "title": paper.title,
            "abstract": paper.abstract,
            "keywords": paper.keywords,
            "status": status_value,
            "submitted_at": paper.submitted_at,
            "author_name": current_user.full_name,
            "author_email": current_user.email,
            "submitted_authors": submitted_authors,
        })

    return result

# =====================================================
# 3. DOWNLOAD PAPER PDF (Access Control Fixed)
# =====================================================
@router.get("/download/{paper_id}")
def download_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()

    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    # ✅ SECURITY 3: Robust Permission Logic
    # Allow if user is: The Author OR An Admin OR A Reviewer
    is_author = paper.author_id == current_user.user_id
    is_admin = current_user.role == "ADMIN"
    is_reviewer = current_user.role == "REVIEWER" 
    
    # (Optional: You can add logic here to check if the reviewer is specifically ASSIGNED to this paper)

    if not (is_author or is_admin or is_reviewer):
        raise HTTPException(status_code=403, detail="You do not have permission to access this file.")

    if not os.path.exists(paper.pdf_path):
        raise HTTPException(status_code=404, detail="File not found on server")

    # Return the file, but force the download name to be the Paper Title
    safe_filename = f"{paper.title[:30].replace(' ', '_')}.pdf"
    
    return FileResponse(
        path=paper.pdf_path,
        media_type="application/pdf",
        filename=safe_filename 
    )

# =====================================================
# 3B. RESUBMIT REVISED PAPER (AUTHOR)
# =====================================================
@router.post("/revise/{paper_id}")
def resubmit_revised_paper(
    paper_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "AUTHOR":
        raise HTTPException(status_code=403, detail="Only authors can resubmit papers")

    paper = db.query(Paper).filter(
        Paper.paper_id == paper_id,
        Paper.author_id == current_user.user_id
    ).first()

    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)
    if status_value.lower() != "revise":
        raise HTTPException(status_code=400, detail="Paper is not in revise status")

    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    # Generate new filename and replace existing file
    file_extension = ".pdf"
    new_filename = f"{uuid.uuid4()}{file_extension}"
    new_path = os.path.join(UPLOAD_DIR, new_filename)

    try:
        with open(new_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception:
        raise HTTPException(status_code=500, detail="Could not save revised file")

    # Best-effort cleanup of old file
    if paper.pdf_path and os.path.exists(paper.pdf_path):
        try:
            os.remove(paper.pdf_path)
        except Exception:
            pass

    now = datetime.utcnow()

    paper.pdf_path = new_path
    paper.status = "resubmitted"
    paper.submitted_at = now

    # Reset reviewer assignments for a new review round
    assignments = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == paper_id
    ).all()
    for assignment in assignments:
        invitation_status = (assignment.invitation_status or "pending").strip().lower()

        # Keep declined reviewers declined; resubmission should not auto re-invite them.
        if invitation_status == "declined":
            continue

        assignment.review_status = "pending"
        assignment.submitted_at = None
        assignment.assigned_at = now
        assignment.deadline = None

        # Keep "accepted" so reviewers don't have to accept again; reset pending cleanly.
        # Also treat reviewers with an existing review as accepted (data repair).
        has_review = (
            db.query(Review.review_id)
            .filter(
                Review.paper_id == assignment.paper_id,
                Review.reviewer_id == assignment.reviewer_id,
            )
            .first()
            is not None
        )

        if invitation_status == "accepted" or has_review:
            assignment.invitation_status = "accepted"
            assignment.decline_reason = None
        else:
            assignment.invitation_status = "pending"
            assignment.responded_at = None
            assignment.decline_reason = None

    db.commit()

    return {"message": "Revised paper uploaded successfully"}

# =====================================================
# 4. AUTHOR DASHBOARD STATS
# =====================================================
@router.get("/author/stats")
def author_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "AUTHOR":
        raise HTTPException(status_code=403, detail="Unauthorized")

    # Base query for this author
    base_query = db.query(Paper).filter(Paper.author_id == current_user.user_id)

    # Note: Status strings must match exactly what is in your DB
    return {
        "total": base_query.count(),
        "under_review": base_query.filter(
            Paper.status.in_(["submitted", "under_review", "revise", "resubmitted"])
        ).count(),
        "accepted": base_query.filter(Paper.status == "accepted").count(),
        "rejected": base_query.filter(Paper.status == "rejected").count(),
    }

# =====================================================
# 5. DECISION HISTORY (Timeline)
# =====================================================
@router.get("/decision-history/{paper_id}")
def author_decision_history(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Ensure author owns the paper
    paper = db.query(Paper).filter(
        Paper.paper_id == paper_id, 
        Paper.author_id == current_user.user_id
    ).first()

    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    decisions = (
        db.query(EditorDecision, User)
        .join(User, EditorDecision.editor_id == User.user_id)
        .filter(EditorDecision.paper_id == paper_id)
        .order_by(EditorDecision.decided_at.desc()) # Newest first
        .all()
    )

    return [
        {
            "final_decision": d.EditorDecision.final_decision,
            "decision_note": d.EditorDecision.decision_note,
            "decided_at": d.EditorDecision.decided_at,
            "editor_name": d.User.full_name, # From joined User table
            "editor_role": d.User.role,
        }
        for d in decisions
    ]

# =====================================================
# 6. REVIEW FEEDBACK (Anonymized)
# =====================================================
@router.get("/author/reviews/{paper_id}")
def author_reviews(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    paper = db.query(Paper).filter(
        Paper.paper_id == paper_id,
        Paper.author_id == current_user.user_id
    ).first()

    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    # Only show reviews that are marked as 'completed'
    reviews = (
        db.query(Review)
        .join(
            ReviewAssignment,
            (ReviewAssignment.paper_id == Review.paper_id)
            & (ReviewAssignment.reviewer_id == Review.reviewer_id)
        )
        .filter(
            Review.paper_id == paper_id,
            ReviewAssignment.review_status == "completed"
        )
        .all()
    )

    

    return {
        "reviews": [
            {
                "recommendation": r.recommendation,
                "comments": r.comments,
                "scores": r.scores,
                "submitted_at": r.reviewed_at,
                "reviewer_label": f"Reviewer {i + 1}" # Keeps anonymity
            }
            for i, r in enumerate(reviews)
        ]
    }

# =====================================================
# 7. AUTHOR TIMELINE (Milestones)
# =====================================================
@router.get("/timeline/{paper_id}")
def author_timeline(
    paper_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Ensure author owns the paper
    paper = db.query(Paper).filter(
        Paper.paper_id == paper_id,
        Paper.author_id == current_user.user_id
    ).first()

    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    events = []

    if paper.submitted_at:
        status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)
        status_lower = (status_value or "").lower()

        # If the current "submitted_at" is after a "revise" decision, treat it as a resubmission
        # even if the paper moved back to "under_review".
        revise_before_submit = (
            db.query(EditorDecision)
            .filter(
                EditorDecision.paper_id == paper_id,
                func.lower(EditorDecision.final_decision) == "revise",
                EditorDecision.decided_at.isnot(None),
                EditorDecision.decided_at < paper.submitted_at,
            )
            .first()
            is not None
        )

        submitted_label = (
            "Paper Resubmitted"
            if status_lower == "resubmitted" or revise_before_submit
            else "Paper Submitted"
        )
        events.append({
            "type": "resubmitted" if submitted_label == "Paper Resubmitted" else "submitted",
            "label": submitted_label,
            "timestamp": paper.submitted_at,
            "meta": {}
        })

    assignments = (
        db.query(ReviewAssignment)
        .filter(ReviewAssignment.paper_id == paper_id)
        .order_by(ReviewAssignment.assigned_at.asc())
        .all()
    )

    for idx, a in enumerate(assignments, start=1):
        if a.assigned_at:
            events.append({
                "type": "assigned",
                "label": "Reviewer Assigned",
                "timestamp": a.assigned_at,
                "meta": {"reviewer_index": idx}
            })
        if a.deadline:
            events.append({
                "type": "deadline",
                "label": "Review Deadline",
                "timestamp": a.deadline,
                "meta": {"reviewer_index": idx}
            })
        if a.submitted_at:
            events.append({
                "type": "review_completed",
                "label": "Review Completed",
                "timestamp": a.submitted_at,
                "meta": {"reviewer_index": idx}
            })

    decisions = (
        db.query(EditorDecision)
        .filter(EditorDecision.paper_id == paper_id)
        .order_by(EditorDecision.decided_at.asc())
        .all()
    )

    for d in decisions:
        if d.decided_at:
            decision_label = "Revision Requested" if (d.final_decision or "").lower() == "revise" else f"Decision: {d.final_decision}"
            events.append({
                "type": "decision",
                "label": decision_label,
                "timestamp": d.decided_at,
                "meta": {
                    "final_decision": d.final_decision,
                    "note": d.decision_note,
                }
            })

    events = [e for e in events if e.get("timestamp")]
    events.sort(key=lambda e: e["timestamp"])

    return events







