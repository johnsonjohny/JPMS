# Simple note: Service logic to generate and store AI summary data for papers.
import os
from datetime import datetime
from typing import List, Optional

from database import SessionLocal
from models import Paper
from services.gemini import summarize_paper_bullets
from services.pdf_utils import extract_pdf_text


def _build_fallback_bullets(title: str, abstract: str, keywords: Optional[str]) -> List[str]:
    """Build a simple local summary when AI provider is unavailable."""
    clean_title = (title or "Untitled submission").strip()
    clean_abstract = " ".join((abstract or "").split())

    bullets: List[str] = [f"Paper title: {clean_title}."]

    if clean_abstract:
        preview = clean_abstract[:220].rstrip()
        if len(clean_abstract) > 220:
            preview += "..."
        bullets.append(f"Abstract preview: {preview}")
    else:
        bullets.append("No abstract text available for summary generation.")

    if keywords:
        bullets.append(f"Keywords: {keywords}.")

    bullets.append("AI provider was unavailable, so this local fallback summary was generated.")
    return bullets[:5]


def generate_ai_summary_for_paper(paper_id: int) -> None:
    db = SessionLocal()
    paper: Optional[Paper] = None

    try:
        paper = db.query(Paper).filter(Paper.paper_id == paper_id).first()
        if not paper:
            return

        # Mark as pending
        paper.ai_summary_status = "pending"
        paper.ai_summary_error = None
        db.commit()

        content = ""
        if paper.pdf_path and os.path.exists(paper.pdf_path):
            content = extract_pdf_text(paper.pdf_path)
        if not content:
            content = paper.abstract or ""

        try:
            # Generate summary from Gemini.
            bullets = summarize_paper_bullets(
                title=paper.title,
                content=content,
                keywords=paper.keywords
            )
            error_message = None
        except Exception as exc:
            # Fallback: always keep feature usable even if AI API is down/quota-limited.
            bullets = _build_fallback_bullets(
                title=paper.title,
                abstract=paper.abstract or content,
                keywords=paper.keywords
            )
            error_message = f"AI fallback used: {str(exc)[:200]}"

        if not bullets:
            raise RuntimeError("Empty summary returned")

        # Save result
        paper.ai_summary_bullets = bullets
        paper.ai_summary_status = "ready"
        paper.ai_summary_updated_at = datetime.utcnow()
        paper.ai_summary_error = error_message
        db.commit()

    except Exception as exc:
        if paper:
            paper.ai_summary_status = "error"
            paper.ai_summary_error = str(exc)[:500]
            paper.ai_summary_updated_at = datetime.utcnow()
            db.commit()

    finally:
        db.close()
