import json
import logging

from api.task_loader import (
    ai_reply_clean,
    lead_intent,
    lead_sentiment,
    lead_urgency,
)
from leads.models import Lead

from .agent import get_llm_with_fallbacks

logger = logging.getLogger(__name__)

VALID_TONES = ("friendly", "formal", "short")
MAX_GOAL_LEN = 200


class LeadNotFound(Exception):
    """Raised when a lead is missing or not owned by the caller."""


class AIProviderError(Exception):
    """Raised when the AI reply cannot be produced or parsed."""


def load_lead(lead_code: str, user_id: str) -> Lead:
    try:
        return Lead.objects.get(lead_code=lead_code, owner__clerk_id=user_id)
    except Lead.DoesNotExist:
        raise LeadNotFound(f"Lead {lead_code} not found.")


def _lead_text_block(lead: Lead) -> str:
    callbacks = lead.callbacks.order_by("-callback_date")[:5]
    callback_lines = [
        f"- {cb.callback_date} {cb.callback_time}: {cb.callback_reason or ''}".strip()
        for cb in callbacks
    ]
    lines = [
        f"Name: {lead.name}",
        f"Company: {lead.company or '-'}",
        f"City: {lead.city or '-'}",
        f"Source: {lead.source or '-'}",
        f"Status: {lead.status}",
        f"Category: {lead.category}",
        f"Score: {lead.score}",
        f"Budget: {lead.budget if lead.budget is not None else '-'}",
        f"Note: {lead.note or '-'}",
        "Last callbacks:",
    ]
    lines.extend(callback_lines or ["- (none)"])
    return "\n".join(lines)


def _non_llm_signals(lead: Lead) -> dict:
    note = lead.note or ""
    return {
        "urgency": lead_urgency.urgency(note),
        "sentiment": lead_sentiment.get_sentiment(note),
        "intent": lead_intent.detect_intent(note),
    }


def _ask_json(system: str, user: str) -> dict:
    """Ask the model for JSON only, retry once, then raise AIProviderError."""
    llm = get_llm_with_fallbacks()
    last_content = ""
    for attempt in range(2):
        prompt = user if attempt == 0 else user + "\n\nReturn only valid JSON."
        response = llm.invoke(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ]
        )
        content = response.content
        if isinstance(content, list):
            content = "".join(
                b.get("text", "") if isinstance(b, dict) else str(b)
                for b in content
            )
        last_content = content.strip()
        try:
            parsed = json.loads(last_content)
            if isinstance(parsed, dict):
                return parsed
        except (json.JSONDecodeError, TypeError):
            pass
    logger.warning("AI reply could not be parsed as JSON: %s", last_content[:200])
    raise AIProviderError("The AI reply could not be read.")


def summarize_lead(lead: Lead) -> dict:
    signals = _non_llm_signals(lead)
    block = _lead_text_block(lead)
    system = (
        "You summarize sales leads. Return ONLY valid JSON with keys "
        '"summary" (2-3 sentences), "next_step" (one sentence), '
        '"urgency" (High|Medium|Low), "sentiment" (Positive|Neutral|Negative). '
        "No markdown, no explanations."
    )
    user = (
        f"Non-LLM signal hints (use as guidance): urgency={signals['urgency']}, "
        f"sentiment={signals['sentiment']}, intent={signals['intent']}.\n\n"
        f"LEAD DATA:\n{block}\n\nJSON:"
    )
    data = _ask_json(system, user)

    summary = ai_reply_clean.clean_reply(str(data.get("summary", "")))
    next_step = ai_reply_clean.clean_reply(str(data.get("next_step", "")))
    urgency = data.get("urgency") or signals["urgency"]
    if urgency not in ("High", "Medium", "Low"):
        urgency = signals["urgency"]
    sentiment = data.get("sentiment") or signals["sentiment"]
    if sentiment not in ("Positive", "Neutral", "Negative"):
        sentiment = signals["sentiment"]

    return {
        "summary": summary,
        "next_step": next_step,
        "urgency": urgency,
        "sentiment": sentiment,
    }


def draft_email(lead: Lead, tone: str, goal: str = "") -> dict:
    if tone not in VALID_TONES:
        raise ValueError("tone must be one of: friendly, formal, short.")
    if goal and len(goal) > MAX_GOAL_LEN:
        raise ValueError(f"goal must be at most {MAX_GOAL_LEN} characters.")

    block = _lead_text_block(lead)
    system = (
        "You draft a sales outreach email. Return ONLY valid JSON with keys "
        '"subject" and "body". No markdown, no explanations.'
    )
    goal_line = f"Goal: {goal}\n" if goal else ""
    user = (
        f"Tone: {tone}.\n{goal_line}\n"
        f"LEAD DATA:\n{block}\n\nJSON:"
    )
    data = _ask_json(system, user)

    subject = ai_reply_clean.clean_reply(str(data.get("subject", "")))
    body = ai_reply_clean.clean_reply(str(data.get("body", "")))
    return {"subject": subject, "body": body}