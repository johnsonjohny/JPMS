# Simple note: Admin routes for users, papers, assignments, decisions, and reports.
from datetime import datetime
import re
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi.responses import StreamingResponse
import io
from datetime import datetime

from database import get_db
from models import Paper, PaperAuthor, User, ReviewAssignment, Review, EditorDecision
from security import get_current_user
from schemas import AssignReviewersWithDeadline
from services.ai_summary import generate_ai_summary_for_paper

router = APIRouter(prefix="/admin", tags=["Admin"])


def _parse_keywords(value: str):
    if not value:
        return set()
    parts = re.split(r"[,;\n]+", value)
    return {p.strip().lower() for p in parts if p.strip()}


def _normalize_name(value: str):
    return (value or "").strip().lower()


# ==================================================
# ADMIN GUARD
# ==================================================
def admin_only(current_user: User = Depends(get_current_user)):
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Admin only")
    return current_user


# ==================================================
# USERS
# ==================================================
@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    return [
        {
            "user_id": u.user_id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "is_active": u.is_active,
            "created_at": u.created_at,
        }
        for u in db.query(User).all()
    ]


# ==================================================
# REVIEWERS LIST (FOR ASSIGNMENT)
# ==================================================
@router.get("/reviewers")
def get_reviewers(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    reviewers = db.query(User).filter(
        User.role == "REVIEWER",
        User.is_active == True
    ).all()

    return [
        {
            "user_id": u.user_id,
            "full_name": u.full_name,
            "email": u.email,
            "expertise_keywords": u.expertise_keywords
        }
        for u in reviewers
    ]


# ==================================================
# REVIEWER SUGGESTIONS (KEYWORD MATCH)
# ==================================================
@router.get("/reviewer-suggestions")
def reviewer_suggestions(
    paper_id: int = Query(...),
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    paper_keywords = _parse_keywords(paper.keywords)
    if not paper_keywords:
        return []

    assigned_ids = {
        r.reviewer_id
        for r in db.query(ReviewAssignment.reviewer_id)
        .filter(ReviewAssignment.paper_id == paper_id)
        .all()
    }

    author_names = {
        _normalize_name(a.name)
        for a in db.query(PaperAuthor).filter(PaperAuthor.paper_id == paper_id).all()
    }

    reviewers = db.query(User).filter(
        User.role == "REVIEWER",
        User.is_active == True
    ).all()

    suggestions = []
    for reviewer in reviewers:
        if reviewer.user_id == paper.author_id:
            continue
        if reviewer.user_id in assigned_ids:
            continue
        if _normalize_name(reviewer.full_name) in author_names:
            continue

        expertise = _parse_keywords(reviewer.expertise_keywords)
        if not expertise:
            continue

        matches = sorted(paper_keywords.intersection(expertise))
        if not matches:
            continue

        suggestions.append({
            "user_id": reviewer.user_id,
            "full_name": reviewer.full_name,
            "email": reviewer.email,
            "expertise_keywords": reviewer.expertise_keywords,
            "match_count": len(matches),
            "match_keywords": matches
        })

    suggestions.sort(key=lambda x: (-x["match_count"], x["full_name"].lower()))
    return suggestions


# ✅ USER STATUS TOGGLE (FIXES YOUR 404)
@router.put("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    is_active: bool = Query(...),
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.user_id == admin.user_id:
        raise HTTPException(
            status_code=400,
            detail="Admin cannot disable themselves"
        )

    user.is_active = is_active
    db.commit()

    return {"message": "User status updated"}


@router.put("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    role: str,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    if role not in ["ADMIN", "REVIEWER", "AUTHOR"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.role = role
    db.commit()

    return {"message": "User role updated"}


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.user_id == admin.user_id:
        raise HTTPException(
            status_code=400,
            detail="Admin cannot delete themselves"
        )

    db.delete(user)
    db.commit()

    return {"message": "User deleted successfully"}


# ==================================================
# PAPERS WITH REVIEWERS
# ==================================================
@router.get("/papers-with-reviewers")
def get_papers_with_reviewers(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    papers = db.query(Paper).all()
    result = []

    for paper in papers:
        assignments = db.query(ReviewAssignment).filter(
            ReviewAssignment.paper_id == paper.paper_id
        ).all()

        reviewers = []
        for a in assignments:
            reviewer = db.query(User).filter(User.user_id == a.reviewer_id).first()
            if reviewer:
                reviewers.append({
                    "user_id": reviewer.user_id,
                    "full_name": reviewer.full_name,
                    "email": reviewer.email,
                    "review_status": a.review_status,
                    "invitation_status": a.invitation_status or "pending",
                    "deadline": a.deadline,
                    "responded_at": a.responded_at,
                    "decline_reason": a.decline_reason,
                })

        author = db.query(User).filter(User.user_id == paper.author_id).first()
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
        decision_locked = status_value.lower() in ["accepted", "rejected"]

        status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)
        result.append({
            "paper_id": paper.paper_id,
            "title": paper.title,
            "abstract": paper.abstract,
            "status": status_value,
            "decision_locked": decision_locked,
            "reviewers": reviewers,
            "author_name": author.full_name if author else None,
            "author_email": author.email if author else None,
            "submitted_authors": submitted_authors,
            "keywords": paper.keywords,
            "submitted_at": paper.submitted_at,
            "submitted_time": paper.submitted_at,
            "ai_summary_status": paper.ai_summary_status,
            "ai_summary_bullets": paper.ai_summary_bullets,
            "ai_summary_updated_at": paper.ai_summary_updated_at,
            "ai_summary_error": paper.ai_summary_error,
        })

    return result


# ==================================================
# AI SUMMARY REGENERATE (ADMIN)
# ==================================================
@router.post("/papers/{paper_id}/ai-summary/regenerate")
def regenerate_ai_summary(
    paper_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    paper.ai_summary_status = "pending"
    paper.ai_summary_error = None
    db.commit()

    background_tasks.add_task(generate_ai_summary_for_paper, paper_id)

    return {"message": "AI summary regeneration started"}


# ==================================================
# ASSIGN REVIEWERS (BULK)
# ==================================================
@router.post("/assign-reviewers")
def assign_reviewers(
    data: AssignReviewersWithDeadline,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    if data.deadline <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="Deadline must be in the future")

    paper = db.query(Paper).filter(Paper.paper_id == data.paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    for reviewer_id in data.reviewer_ids:
        reviewer = db.query(User).filter(
            User.user_id == reviewer_id,
            User.role == "REVIEWER",
            User.is_active == True
        ).first()

        if not reviewer:
            continue

        exists = db.query(ReviewAssignment).filter(
            ReviewAssignment.paper_id == data.paper_id,
            ReviewAssignment.reviewer_id == reviewer_id
        ).first()

        if exists:
            # Allow admin to set or refresh deadline for existing assignments.
            exists.deadline = data.deadline
            if (exists.invitation_status or "pending").strip().lower() == "declined":
                exists.invitation_status = "pending"
                exists.review_status = "pending"
                exists.responded_at = None
                exists.decline_reason = None
                exists.submitted_at = None
            if not exists.assigned_at:
                exists.assigned_at = datetime.utcnow()
            continue

        db.add(
            ReviewAssignment(
                paper_id=data.paper_id,
                reviewer_id=reviewer_id,
                deadline=data.deadline,
                review_status="pending",
                invitation_status="pending",
                assigned_at=datetime.utcnow()
            )
        )

    db.commit()

    return {"message": "Review invitations sent successfully"}


# ==================================================
# ASSIGN SINGLE REVIEWER (FRONTEND MODAL)
# ==================================================
@router.post("/assign-reviewer")
def assign_reviewer(
    paper_id: int,
    reviewer_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    reviewer = db.query(User).filter(
        User.user_id == reviewer_id,
        User.role == "REVIEWER",
        User.is_active == True
    ).first()

    if not reviewer:
        raise HTTPException(status_code=404, detail="Reviewer not found or inactive")

    exists = db.query(ReviewAssignment).filter(
        ReviewAssignment.paper_id == paper_id,
        ReviewAssignment.reviewer_id == reviewer_id
    ).first()

    if exists:
        if (exists.invitation_status or "pending").strip().lower() == "declined":
            exists.invitation_status = "pending"
            exists.review_status = "pending"
            exists.responded_at = None
            exists.decline_reason = None
            exists.submitted_at = None
            exists.assigned_at = datetime.utcnow()
            db.commit()
            return {"message": "Reviewer invitation sent successfully"}
        raise HTTPException(status_code=400, detail="Reviewer already assigned")

    db.add(
        ReviewAssignment(
            paper_id=paper_id,
            reviewer_id=reviewer_id,
            review_status="pending",
            invitation_status="pending",
            assigned_at=datetime.utcnow()
        )
    )

    db.commit()

    return {"message": "Reviewer invitation sent successfully"}


# ==================================================
# PAPER REVIEWS
# ==================================================
@router.get("/paper-reviews/{paper_id}")
def get_paper_reviews(
    paper_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    reviews = db.query(Review, User).join(
        User, Review.reviewer_id == User.user_id
    ).filter(Review.paper_id == paper_id).all()

    return [
        {
            "reviewer_name": user.full_name,
            "comments": review.comments,
            "recommendation": review.recommendation,
            "scores": review.scores,
            "total_score": review.total_score,
            "submitted_at": review.reviewed_at
        }
        for review, user in reviews
    ]


# ==================================================
# DECISION HISTORY (ADMIN)
# ==================================================
@router.get("/decision-history/{paper_id}")
def admin_decision_history(
    paper_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    decisions = (
        db.query(EditorDecision, User)
        .join(User, EditorDecision.editor_id == User.user_id)
        .filter(EditorDecision.paper_id == paper_id)
        .order_by(EditorDecision.decided_at.desc())
        .all()
    )

    return [
        {
            "final_decision": d.final_decision,
            "decision_note": d.decision_note,
            "decided_at": d.decided_at,
            "editor_name": u.full_name,
            "editor_role": u.role,
        }
        for d, u in decisions
    ]


# ==================================================
# FINAL DECISION (ONLY ONCE)
# ==================================================
@router.post("/final-decision")
def final_decision(
    data: dict,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    paper = db.query(Paper).filter(Paper.paper_id == data["paper_id"]).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    decision = data.get("decision")
    if decision not in ["accepted", "rejected", "revise"]:
        raise HTTPException(status_code=400, detail="Invalid decision")

    paper.status = decision

    db.add(
        EditorDecision(
            paper_id=paper.paper_id,
            editor_id=admin.user_id,
            final_decision=decision,
            decision_note=data.get("note"),
            decided_at=datetime.utcnow()
        )
    )

    db.commit()
    return {"message": "Final decision saved successfully"}


# ==================================================
# ANALYTICS
# ==================================================
@router.get("/analytics")
def analytics(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    status_counts = db.query(
        Paper.status,
        func.count(Paper.paper_id)
    ).group_by(Paper.status).all()

    return {
        "total_papers": db.query(Paper).count(),
        "papers_by_status": dict(status_counts),
        "total_users": db.query(User).count(),
        "active_users": db.query(User).filter(User.is_active == True).count(),
        "total_reviews": db.query(Review).count(),
        "total_reviewers": db.query(User).filter(
            User.role == "REVIEWER",
            User.is_active == True
        ).count(),
        "avg_reviews_per_paper": (
            db.query(Review).count() / db.query(Paper).count()
            if db.query(Paper).count() > 0 else 0
        ),
    }


# ==================================================
# SUMMARY REPORT (ADMIN)
# ==================================================
@router.get("/report")
def summary_report(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    total_submissions = db.query(Paper).count()

    pending = db.query(Paper).filter(Paper.status == "pending").count()
    under_review = db.query(Paper).filter(
        Paper.status.in_(["submitted", "under_review", "revise", "resubmitted"])
    ).count()
    accepted = db.query(Paper).filter(Paper.status == "accepted").count()
    rejected = db.query(Paper).filter(Paper.status == "rejected").count()

    total_reviews = db.query(Review).count()
    total_reviewers = db.query(User).filter(
        User.role == "REVIEWER",
        User.is_active == True
    ).count()

    return {
        "submissions": {
            "total": total_submissions,
            "pending": pending,
            "under_review": under_review,
            "accepted": accepted,
            "rejected": rejected,
        },
        "reviews": {
            "total_reviewers": total_reviewers,
            "total_reviews": total_reviews,
            "avg_reviews_per_paper": (
                round(total_reviews / total_submissions, 2)
                if total_submissions > 0 else 0
            ),
        },
    }


# ==================================================
# REVIEWER WORKLOAD (ADMIN)
# ==================================================
@router.get("/reviewer-workload")
def reviewer_workload(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    reviewers = db.query(User).filter(User.role == "REVIEWER").all()
    reviewer_ids = [r.user_id for r in reviewers]

    assignments = []
    if reviewer_ids:
        assignments = (
            db.query(ReviewAssignment)
            .filter(ReviewAssignment.reviewer_id.in_(reviewer_ids))
            .all()
        )

    counts = {
        r.user_id: {"pending": 0, "completed": 0, "overdue": 0, "total": 0}
        for r in reviewers
    }

    for a in assignments:
        c = counts.get(a.reviewer_id)
        if not c:
            continue
        if (a.invitation_status or "pending").strip().lower() != "accepted":
            continue
        status = (a.review_status or "").lower()
        if status in c:
            c[status] += 1
        c["total"] += 1

    return [
        {
            "user_id": r.user_id,
            "full_name": r.full_name,
            "email": r.email,
            "is_active": r.is_active,
            "pending": counts[r.user_id]["pending"],
            "completed": counts[r.user_id]["completed"],
            "overdue": counts[r.user_id]["overdue"],
            "total_assigned": counts[r.user_id]["total"],
        }
        for r in reviewers
    ]


# ==================================================
# REPORTS (ADMIN)
# ==================================================
@router.get("/reports/submissions.pdf")
def report_submissions(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    try:
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet
    except Exception:
        raise HTTPException(status_code=500, detail="Report generation requires 'reportlab'. Please install it.")

    rows = (
        db.query(Paper, User)
        .join(User, Paper.author_id == User.user_id)
        .order_by(Paper.submitted_at.desc())
        .all()
    )
    paper_ids = [paper.paper_id for paper, _ in rows]
    primary_author_map = {}
    if paper_ids:
        primary_rows = (
            db.query(PaperAuthor)
            .filter(
                PaperAuthor.paper_id.in_(paper_ids),
                PaperAuthor.is_primary == True
            )
            .all()
        )
        primary_author_map = {pa.paper_id: pa.name for pa in primary_rows}

    status_counts = {
        "submitted": 0,
        "under_review": 0,
        "revise": 0,
        "resubmitted": 0,
        "accepted": 0,
        "rejected": 0,
    }
    for paper, _ in rows:
        status_value = (paper.status.value if hasattr(paper.status, "value") else str(paper.status)).lower()
        if status_value in status_counts:
            status_counts[status_value] += 1

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(letter),
        leftMargin=24,
        rightMargin=24,
        topMargin=28,
        bottomMargin=24
    )
    styles = getSampleStyleSheet()
    elements = []
    elements.append(Paragraph("JournalFlow", styles["Heading2"]))
    elements.append(Paragraph("Submissions Report", styles["Title"]))
    elements.append(Paragraph(f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]))
    if rows:
        first_date = min([p.submitted_at for p, _ in rows if p.submitted_at])
        last_date = max([p.submitted_at for p, _ in rows if p.submitted_at])
        if first_date and last_date:
            elements.append(Paragraph(
                f"Date Range: {first_date.strftime('%Y-%m-%d')} to {last_date.strftime('%Y-%m-%d')}",
                styles["Normal"]
            ))
    elements.append(Spacer(1, 8))
    elements.append(Paragraph(f"Total Submissions: {len(rows)}", styles["Normal"]))
    elements.append(Paragraph(
        "Status Breakdown: "
        f"Submitted {status_counts['submitted']}, "
        f"Under Review {status_counts['under_review']}, "
        f"Revise {status_counts['revise']}, "
        f"Resubmitted {status_counts['resubmitted']}, "
        f"Accepted {status_counts['accepted']}, "
        f"Rejected {status_counts['rejected']}",
        styles["Normal"]
    ))
    elements.append(Spacer(1, 12))

    data = [[
        "Paper ID",
        "Title",
        "Primary Author",
        "Status",
        "Submitted At",
        "Author ID",
        "Author Email",
        "Keywords"
    ]]
    for paper, author in rows:
        submitted_at = paper.submitted_at.strftime("%Y-%m-%d %H:%M") if paper.submitted_at else ""
        title = paper.title if len(paper.title) <= 54 else paper.title[:51] + "..."
        keywords = (paper.keywords or "").strip()
        keywords = keywords if len(keywords) <= 40 else keywords[:37] + "..."
        status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)
        data.append([
            str(paper.paper_id),
            Paragraph(title, styles["Normal"]),
            primary_author_map.get(paper.paper_id) or author.full_name,
            status_value,
            submitted_at,
            str(author.user_id),
            author.email,
            keywords
        ])

    col_widths = [50, 170, 120, 70, 90, 55, 150, 130]
    total_width = sum(col_widths)
    if total_width > doc.width:
        scale = doc.width / total_width
        col_widths = [max(40, int(w * scale)) for w in col_widths]

    table = Table(data, repeatRows=1, colWidths=col_widths)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.black),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.whitesmoke]),
    ]))

    elements.append(table)
    doc.build(elements)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=submissions_report.pdf"}
    )


@router.get("/reports/reviews.pdf")
def report_reviews(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only)
):
    try:
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet
    except Exception:
        raise HTTPException(status_code=500, detail="Report generation requires 'reportlab'. Please install it.")

    rows = (
        db.query(Review, Paper, User)
        .join(Paper, Review.paper_id == Paper.paper_id)
        .join(User, Review.reviewer_id == User.user_id)
        .order_by(Review.reviewed_at.desc())
        .all()
    )
    recommendation_counts = {"accept": 0, "revise": 0, "reject": 0}
    score_total = 0
    score_count = 0
    for review, _, _ in rows:
        rec = (review.recommendation or "").lower()
        if rec in recommendation_counts:
            recommendation_counts[rec] += 1
        if review.total_score is not None:
            score_total += review.total_score
            score_count += 1
    avg_score = round(score_total / score_count, 2) if score_count else 0

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(letter),
        leftMargin=24,
        rightMargin=24,
        topMargin=28,
        bottomMargin=24
    )
    styles = getSampleStyleSheet()
    elements = []
    elements.append(Paragraph("JournalFlow", styles["Heading2"]))
    elements.append(Paragraph("Reviews Report", styles["Title"]))
    elements.append(Paragraph(f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]))
    if rows:
        first_date = min([r.reviewed_at for r, _, _ in rows if r.reviewed_at])
        last_date = max([r.reviewed_at for r, _, _ in rows if r.reviewed_at])
        if first_date and last_date:
            elements.append(Paragraph(
                f"Date Range: {first_date.strftime('%Y-%m-%d')} to {last_date.strftime('%Y-%m-%d')}",
                styles["Normal"]
            ))
    elements.append(Spacer(1, 8))
    elements.append(Paragraph(f"Total Reviews: {len(rows)}", styles["Normal"]))
    elements.append(Paragraph(
        "Recommendation Breakdown: "
        f"Accept {recommendation_counts['accept']}, "
        f"Revise {recommendation_counts['revise']}, "
        f"Reject {recommendation_counts['reject']}",
        styles["Normal"]
    ))
    elements.append(Paragraph(f"Average Review Score: {avg_score}", styles["Normal"]))
    elements.append(Spacer(1, 12))

    data = [[
        "Review ID",
        "Paper ID",
        "Paper Title",
        "Reviewer ID",
        "Reviewer",
        "Paper Status",
        "Recommendation",
        "Total Score",
        "Reviewed At"
    ]]
    for review, paper, reviewer in rows:
        reviewed_at = review.reviewed_at.strftime("%Y-%m-%d %H:%M") if review.reviewed_at else ""
        title = paper.title if len(paper.title) <= 52 else paper.title[:49] + "..."
        status_value = paper.status.value if hasattr(paper.status, "value") else str(paper.status)
        recommendation = (review.recommendation or "").replace("_", " ")
        data.append([
            str(review.review_id),
            str(paper.paper_id),
            Paragraph(title, styles["Normal"]),
            str(reviewer.user_id),
            f"{reviewer.full_name}\n{reviewer.email}",
            status_value,
            recommendation,
            str(review.total_score),
            reviewed_at
        ])

    col_widths = [50, 50, 165, 55, 165, 70, 90, 65, 90]
    total_width = sum(col_widths)
    if total_width > doc.width:
        scale = doc.width / total_width
        col_widths = [max(40, int(w * scale)) for w in col_widths]

    table = Table(data, repeatRows=1, colWidths=col_widths)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.black),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.whitesmoke]),
    ]))

    elements.append(table)
    doc.build(elements)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=reviews_report.pdf"}
    )



