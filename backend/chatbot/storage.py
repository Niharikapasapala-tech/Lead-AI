"""Document object storage adapter (Supabase Storage with local fallback).

Provides ``upload_document(user_id, key, data, content_type)`` and
``delete_document(key)``. When ``SUPABASE_URL`` and
``SUPABASE_SERVICE_ROLE_KEY`` are configured, objects are stored in the
Supabase Storage bucket (``SUPABASE_STORAGE_BUCKET``, default
``chatbot-documents``); otherwise they are persisted under ``MEDIA_ROOT``.
"""

import logging
from pathlib import Path

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def _supabase_config():
    url = (getattr(settings, "SUPABASE_URL", None) or "").rstrip("/")
    key = getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", None) or ""
    bucket = (
        getattr(settings, "SUPABASE_STORAGE_BUCKET", None)
        or "chatbot-documents"
    )
    return url, key, bucket


def upload_document(
    user_id: str,
    key: str,
    data: bytes,
    content_type: str = "application/octet-stream",
) -> str:
    """Upload document bytes and return the stored object key."""
    object_key = f"chat_attachments/{user_id}/{key}".lstrip("/")
    url, service_key, bucket = _supabase_config()

    if url and service_key:
        endpoint = f"{url}/storage/v1/object/{bucket}/{object_key}"
        resp = requests.post(
            endpoint,
            headers={
                "Authorization": f"Bearer {service_key}",
                "apikey": service_key,
                "Content-Type": content_type or "application/octet-stream",
                "x-upsert": "true",
            },
            data=data,
            timeout=30,
        )
        resp.raise_for_status()
        return object_key

    # Local MEDIA_ROOT fallback when Supabase Storage credentials are unset.
    media_root = Path(settings.MEDIA_ROOT)
    dest = media_root / object_key
    dest.parent.mkdir(parents=True, exist_ok=True)
    with open(dest, "wb") as f:
        f.write(data)
    return object_key


def delete_document(key: str) -> None:
    """Delete a stored document object by its storage key."""
    if not key:
        return
    clean_key = key.lstrip("/")
    url, service_key, bucket = _supabase_config()

    if url and service_key:
        endpoint = f"{url}/storage/v1/object/{bucket}/{clean_key}"
        resp = requests.delete(
            endpoint,
            headers={
                "Authorization": f"Bearer {service_key}",
                "apikey": service_key,
            },
            timeout=30,
        )
        if resp.status_code not in (200, 204, 404):
            resp.raise_for_status()
        return

    file_path = Path(settings.MEDIA_ROOT) / clean_key
    if file_path.exists():
        file_path.unlink()
