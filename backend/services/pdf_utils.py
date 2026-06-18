# Simple note: Utility helpers for extracting text from uploaded PDF files.
from typing import Optional


def extract_pdf_text(path: str, max_pages: int = 5, max_chars: int = 8000) -> str:
    try:
        from pypdf import PdfReader
    except Exception:
        return ""

    try:
        reader = PdfReader(path)
    except Exception:
        return ""

    chunks = []
    total = 0
    for page in reader.pages[:max_pages]:
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        if not text:
            continue
        remaining = max_chars - total
        if remaining <= 0:
            break
        if len(text) > remaining:
            text = text[:remaining]
        chunks.append(text)
        total += len(text)

    return "\n".join(chunks).strip()

