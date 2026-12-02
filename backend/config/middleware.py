"""Resilience middleware for a small shared connection pool.

In local/dev the Supabase pooler runs in session mode with a low client cap
(~15). With the dev autoreloader's two processes and a browser issuing several
concurrent requests (React StrictMode can double them), the pooler can
momentarily refuse new connections with ``FATAL ... max clients reached``.

Rather than surfacing that transient condition as a 500, transparently retry
the request once for idempotent (safe) methods. Non-idempotent methods are
never retried, so POST/PUT/PATCH semantics are preserved.
"""

import logging
import time

from django.db import OperationalError

logger = logging.getLogger(__name__)

# Substrings that identify a transient connection/pooler problem worth retrying.
_TRANSIENT_MARKERS = (
    "max clients",
    "too many clients",
    "max clients reached",
    "server closed the connection",
    "could not connect",
    "connection refused",
    "connection failed",
    "temporary failure",
    "too many connections",
)

_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS", "TRACE"})


def _is_transient(exc: OperationalError) -> bool:
    text = str(exc).lower()
    return any(marker in text for marker in _TRANSIENT_MARKERS)


class RetryOnTransientConnectionErrorMiddleware:
    """Retry idempotent requests once on a transient DB connection error."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        try:
            return self.get_response(request)
        except OperationalError as exc:
            if request.method in _SAFE_METHODS and _is_transient(exc):
                logger.warning(
                    "Transient DB connection error for %s %s; retrying once: %s",
                    request.method,
                    request.path,
                    exc,
                )
                time.sleep(0.2)
                return self.get_response(request)
            raise