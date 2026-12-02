"""Extract plain text from an uploaded chat attachment.

Supports text-like files (txt, csv, md, json, code, logs) natively and PDF /
DOCX via optional libraries (pypdf, python-docx). Output is truncated to a
safe length so it can be fed to the LLM as context.
"""

import logging

logger = logging.getLogger(__name__)

MAX_TEXT_LEN = 20000

TEXT_EXTENSIONS = {
    ".txt", ".csv", ".md", ".markdown", ".json", ".log", ".yaml", ".yml",
    ".py", ".js", ".ts", ".jsx", ".tsx", ".html", ".css", ".xml", ".ini",
    ".cfg", ".sql", ".sh",
}


class UnsupportedAttachment(Exception):
    """Raised when a file type cannot be read as text."""


def extract_text(filename: str, data: bytes) -> str:
    lower = (filename or "").lower()

    if lower.endswith(".pdf"):
        text = _from_pdf(data)
    elif lower.endswith(".docx"):
        text = _from_docx(data)
    else:
        text = _from_bytes(data)

    text = (text or "").strip()
    if not text:
        raise UnsupportedAttachment("The file has no readable text.")
    if len(text) > MAX_TEXT_LEN:
        text = text[:MAX_TEXT_LEN]
    return text


def _from_bytes(data: bytes) -> str:
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise UnsupportedAttachment("Unable to decode the file as text.")


def _from_pdf(data: bytes) -> str:
    import io

    try:
        from pypdf import PdfReader
    except Exception:  # noqa: BLE001
        raise UnsupportedAttachment("PDF support requires the pypdf package.")

    reader = PdfReader(io.BytesIO(data))
    parts = [(page.extract_text() or "") for page in reader.pages]
    return "\n".join(parts)


def _from_docx(data: bytes) -> str:
    import io

    try:
        from docx import Document
    except Exception:  # noqa: BLE001
        raise UnsupportedAttachment("DOCX support requires the python-docx package.")

    document = Document(io.BytesIO(data))
    return "\n".join(p.text for p in document.paragraphs)