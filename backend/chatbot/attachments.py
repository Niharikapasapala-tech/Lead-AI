"""Validate and extract plain text from an uploaded chat attachment.

Supports `.pdf`, `.docx`, `.txt`, `.md`, and `.csv` up to 5 MB.
Checks both lowercased file extension and magic bytes (`%PDF` for PDF,
`PK` for DOCX) before extracting text.
"""

import logging
from pathlib import Path

logger = logging.getLogger(__name__)

MAX_TEXT_LEN = 20000
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".csv"}
TEXT_EXTENSIONS = {".txt", ".md", ".csv"}


class UnsupportedAttachment(Exception):
    """Raised when a file type or content cannot be accepted/read."""


class AttachmentTooLarge(Exception):
    """Raised when an uploaded file exceeds MAX_UPLOAD_BYTES."""


def sanitize_filename(filename: str) -> str:
    """Return a clean filename with path separators stripped, max 255 chars."""
    raw = (filename or "").replace("\\", "/").split("/")[-1].strip()
    if not raw:
        return "document"
    if len(raw) <= 255:
        return raw
    ext = Path(raw).suffix[:32]
    stem = raw[: 255 - len(ext)]
    return f"{stem}{ext}"


def validate_extension(filename: str) -> str:
    """Return the lowercased allowed extension or raise UnsupportedAttachment."""
    ext = Path((filename or "").replace("\\", "/").split("/")[-1]).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise UnsupportedAttachment("This file type is not supported.")
    return ext


def validate_size(size: int) -> None:
    """Ensure file size does not exceed MAX_UPLOAD_BYTES (5 MB)."""
    if size is not None and size > MAX_UPLOAD_BYTES:
        raise AttachmentTooLarge("Files up to 5 MB are allowed.")


def validate_magic_bytes(ext: str, data: bytes) -> None:
    """Verify magic bytes match the declared extension for binary formats."""
    if ext == ".pdf" and not data.startswith(b"%PDF"):
        raise UnsupportedAttachment("This file type is not supported.")
    if ext == ".docx" and not data.startswith(b"PK"):
        raise UnsupportedAttachment("This file type is not supported.")


def extract_text(filename: str, data: bytes) -> str:
    """Validate extension/size/magic-bytes and extract plain text from bytes."""
    validate_size(len(data))
    ext = validate_extension(filename)
    validate_magic_bytes(ext, data)

    if ext == ".pdf":
        text = _from_pdf(data)
    elif ext == ".docx":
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
