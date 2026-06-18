# Simple note: Wrapper for calling Gemini API to create paper summaries.
import os
from typing import List, Optional

MODEL_NAME = "gemini-2.5-flash"


def _get_client():
    try:
        from google import genai
    except Exception as exc:
        raise RuntimeError("Missing dependency: google-genai") from exc

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")

    return genai.Client(api_key=api_key)


def summarize_paper_bullets(
    title: str,
    content: str,
    keywords: Optional[str] = None
) -> List[str]:
    content = content[:4000]  # token safety

    prompt = (
        "You are an academic editor. Summarize this submission for admins.\n\n"
        f"Title: {title}\n"
        f"Submission Content: {content}\n"
        f"Keywords: {keywords or 'N/A'}\n\n"
        "Return 3-5 concise bullet points. Each bullet <= 18 words.\n"
        "Focus on novelty, methods, results, and limitations when present.\n"
        "Only return bullet points, one per line."
    )

    client = _get_client()
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt
    )

    text = (response.text or "").strip()
    if not text:
        raise RuntimeError("Gemini returned empty response")

    bullets: List[str] = []
    for line in text.splitlines():
        # Keep stripping common bullet markers using ASCII-safe tokens.
        cleaned = line.strip()
        for marker in ("-", "*", "+"):
            if cleaned.startswith(marker):
                cleaned = cleaned[len(marker):].strip()
                break
        if cleaned:
            bullets.append(cleaned)

    lowered = " ".join(bullets).lower()
    if "temporarily unavailable" in lowered or "unable to" in lowered:
        raise RuntimeError("Gemini response indicates summary unavailable")

    return bullets[:5]
