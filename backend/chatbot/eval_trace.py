"""Concurrency-safe JSONL evaluation trace writer for chatbot turns.

Each turn appends one JSON object recording the route, intent, retrieval
iterations, evidence, answer, citations, latency, tokens, model, errors and
fallback path. Appends are guarded by a threading lock so concurrent turns
(or threads streaming) do not interleave or corrupt lines.
"""

import json
import logging
import threading
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings

logger = logging.getLogger(__name__)

_lock = threading.RLock()
_path = None


def _trace_path() -> Path:
    global _path
    if _path is None:
        env_path = getattr(settings, "EVAL_TRACE_PATH", None)
        if env_path:
            _path = Path(env_path)
        else:
            data_dir = getattr(settings, "CHATBOT_DATA_DIR", None)
            if not data_dir:
                base = getattr(settings, "BASE_DIR", None)
                if base is None:
                    base = Path(__file__).resolve().parent.parent
                data_dir = Path(base) / ".cache" / "chatbot"
            _path = Path(data_dir) / "eval_traces.jsonl"
    return _path


def record_trace(thread_id: str, user_id: str, trace_dict: dict) -> None:
    """Append one evaluation trace record as a JSONL line.

    ``trace_dict`` should contain at least ``intent``, ``route`` and
    ``iterations``. Fields missing from the dict are filled with safe
    defaults so every record has a stable shape.
    """
    enabled = getattr(settings, "EVAL_TRACE_ENABLED", True)
    if not enabled:
        return

    record = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "thread_id": thread_id,
        "user_id": user_id,
        "intent": trace_dict.get("intent", ""),
        "route": trace_dict.get("route", ""),
        "route_reason": trace_dict.get("route_reason", ""),
        "iterations": trace_dict.get("iterations", []),
        "answer": trace_dict.get("answer", ""),
        "citations": trace_dict.get("citations", []),
        "latency_ms": trace_dict.get("latency_ms"),
        "prompt_tokens": trace_dict.get("prompt_tokens"),
        "completion_tokens": trace_dict.get("completion_tokens"),
        "model": trace_dict.get("model", ""),
        "error": trace_dict.get("error", ""),
        "fallback_path": trace_dict.get("fallback_path", ""),
    }

    line = json.dumps(record, ensure_ascii=False)
    path = _trace_path()

    try:
        with _lock:
            path.parent.mkdir(parents=True, exist_ok=True)
            with open(path, "a", encoding="utf-8") as f:
                f.write(line + "\n")
    except Exception as err:  # never break chat on trace failure
        logger.warning("Failed to write eval trace: %s", err)
