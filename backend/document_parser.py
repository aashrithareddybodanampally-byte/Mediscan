"""
document_parser.py — Extracts text from PDF, DOCX, and TXT files.
"""
import io
import re
from pathlib import Path
from typing import Optional


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from PDF using PyMuPDF."""
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text_parts = []
        for page in doc:
            text_parts.append(page.get_text("text"))
        doc.close()
        return "\n".join(text_parts)
    except Exception as e:
        raise ValueError(f"Failed to parse PDF: {e}")


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text from DOCX using python-docx."""
    try:
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(paragraphs)
    except Exception as e:
        raise ValueError(f"Failed to parse DOCX: {e}")


def extract_text_from_txt(file_bytes: bytes) -> str:
    """Decode plain text."""
    for encoding in ("utf-8", "latin-1", "cp1252"):
        try:
            return file_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ValueError("Could not decode text file.")


def extract_text(filename: str, file_bytes: bytes) -> str:
    """Dispatch based on file extension."""
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext == ".docx":
        return extract_text_from_docx(file_bytes)
    elif ext == ".txt":
        return extract_text_from_txt(file_bytes)
    else:
        raise ValueError(f"Unsupported file type: {ext}")


# ─── Section Detection ─────────────────────────────────────────────────────────

SECTION_PATTERNS = {
    "abstract": r"(?i)^(?:0\.?\s+)?(abstract|summary)[\s:]*",
    "introduction": r"(?i)^(?:1\.?\s+)?(introduction|background)[\s:]*",
    "methods": r"(?i)^(?:2\.?\s+)?(methods?|methodology|materials?\s+and\s+methods?)[\s:]*",
    "results": r"(?i)^(?:3\.?\s+)?(results?|results?\s+and\s+discussion|findings)[\s:]*",
    "discussion": r"(?i)^(?:4\.?\s+)?(discussion|comment)[\s:]*",
    "conclusion": r"(?i)^(?:5\.?\s+)?(conclusion[s]?|concluding\s+remarks?)[\s:]*",
    "acknowledgements": r"(?i)^(?:6\.?\s+)?(acknowledgements?|acknowledgments?)[\s:]*",
    "author_contributions": r"(?i)^(?:author\s+contributions?|contributors?)[\s:]*",
    "funding": r"(?i)^(?:funding|financial\s+support)[\s:]*",
    "conflicts": r"(?i)^(?:conflicts?\s+of\s+interest|competing\s+interests?)[\s:]*",
    "references": r"(?i)^(?:references?|bibliography)[\s:]*",
}

def detect_sections(text: str) -> dict:
    """
    Splits text into named sections using header pattern matching.
    Returns a dict: {section_name: section_text}
    """
    lines = text.split("\n")
    sections = {}
    current_section = "full_text"
    current_lines = []

    for line in lines:
        stripped = line.strip()
        matched_section = None
        rest_of_line = ""

        # Check exact matches first
        for section_name, pattern in SECTION_PATTERNS.items():
            if re.match(pattern + r"$", stripped):
                matched_section = section_name
                break

        # If not exact match, check inline colon suffix (e.g. "Results:...")
        if not matched_section:
            for section_name, pattern in SECTION_PATTERNS.items():
                m = re.match(pattern + r"(.+)$", stripped)
                if m:
                    # heuristic: prevent matching simple sentences that happen to start with the word
                    if ":" in stripped[:30] or len(stripped.split()) < 5 or stripped.lower().startswith(section_name[:4]):
                        matched_section = section_name
                        rest_of_line = m.group(m.lastindex)
                        break

        if matched_section:
            if current_lines:
                sections[current_section] = " ".join(l.strip() for l in current_lines if l.strip())
            current_section = matched_section
            current_lines = [rest_of_line] if rest_of_line else []
        else:
            current_lines.append(line)

    if current_lines:
        sections[current_section] = " ".join(l.strip() for l in current_lines if l.strip())

    named = {k: v for k, v in sections.items() if k != "full_text"}
    if not named:
        sections = {"full_text": text}

    return sections


def estimate_reading_time(text: str, wpm: int = 250) -> dict:
    """Estimate reading time in minutes."""
    words = len(text.split())
    minutes = round(words / wpm)
    return {
        "word_count": words,
        "estimated_minutes": max(1, minutes),
        "reading_speed_wpm": wpm,
    }


def extract_metadata(text: str, filename: str) -> dict:
    """
    Heuristically extract title, potential authors from the first ~500 chars.
    """
    first_block = text[:600].strip()
    lines = [l.strip() for l in first_block.split("\n") if l.strip()]
    title = lines[0] if lines else filename
    possible_authors = lines[1] if len(lines) > 1 else "Unknown"
    return {
        "filename": filename,
        "title": title[:200],
        "possible_authors": possible_authors[:200],
        "char_count": len(text),
    }