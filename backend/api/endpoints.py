"""One API endpoint per lead task.

Each endpoint is declared once in ENDPOINTS below: its URL, Swagger tag,
request fields, response fields, an example, and a small handler that calls
the teammate's function. `build_view` turns each declaration into a DRF view
with full OpenAPI docs.

To add an endpoint for a new task:
  1. load the module in task_loader.py
  2. add an Endpoint(...) entry to ENDPOINTS
"""

from dataclasses import dataclass
from datetime import date
from typing import Any, Callable

from rest_framework import serializers

from . import task_loader as t

# Upper bounds on input sizes so no single request can make the server do
# unbounded work.
MAX_TEXT = 2000
MAX_SHORT = 200
MAX_ITEMS = 1000


def text(max_length=MAX_TEXT, **kwargs):
    return serializers.CharField(max_length=max_length, trim_whitespace=False, **kwargs)


def items(child, **kwargs):
    kwargs.setdefault("max_length", MAX_ITEMS)
    return serializers.ListField(child=child, **kwargs)


# Nested shapes reused by several endpoints
class NameEmailLead(serializers.Serializer):
    name = text(MAX_SHORT, allow_blank=True)
    email = text(254, allow_blank=True)


class ScoredLead(serializers.Serializer):
    name = text(MAX_SHORT)
    score = serializers.IntegerField(min_value=0, max_value=100)


@dataclass
class Endpoint:
    path: str
    name: str
    tag: str
    summary: str
    request: dict
    response: dict
    handler: Callable[[dict], Any]
    example: dict
    description: str = ""
    validate: Callable[[dict], None] | None = None
    author: str | None = None
    source: str = ""


def _check_conversion(data):
    if data["converted"] > data["total"]:
        raise serializers.ValidationError({"converted": "Cannot be more than total."})


def _check_age(data):
    today = data.get("today") or date.today()
    if data["created"] > today:
        raise serializers.ValidationError({"created": "Cannot be in the future."})


def _check_lead_dict(data):
    if len(data["lead"]) > 50:
        raise serializers.ValidationError({"lead": "Too many fields (max 50)."})


ALLOWED_STATUSES = list(t.lead_status_flow.ALLOWED.keys())

ENDPOINTS = [
    # ---------------------------------------------------------------- AI
    Endpoint(
        path="ai/clean-reply", name="CleanReply", tag="AI",
        summary="Clean an AI reply",
        description="Trims whitespace, removes a leading `AI:` prefix and collapses spaces. Empty input returns `No suggestion`.",
        request={"text": text(allow_blank=True)},
        response={"reply": serializers.CharField()},
        handler=lambda d: {"reply": t.ai_reply_clean.clean_reply(d["text"])},
        example={"text": "  AI: Call Ravi first today. "},
        author="Aravind", source="lead_tasks/ai_reply_clean.py",
    ),
    # Endpoint(
    #     path="auth/me",
    #     name="CurrentUser",
    #     tag="Auth",
    #     summary="Get the current authenticated user",
    #     request={},
    #     response={"clerk_user_id": serializers.CharField()},
    #     handler=lambda d: {"clerk_user_id": "dummy_user_id"},
    #     example={},
    #     author="Aravind",
    #     source="api/clerk_auth.py",
    # ),
    Endpoint(
        path="ai/prompt", name="BuildPrompt", tag="AI",
        summary="Build an AI prompt for a lead",
        request={"name": text(MAX_SHORT), "source": text(MAX_SHORT), "message": text()},
        response={"prompt": serializers.CharField()},
        handler=lambda d: {"prompt": t.lead_prompt_builder.build_prompt(d)},
        example={"name": "Ravi", "source": "Website", "message": "Need pricing for 10 users"},
        author="Sivanesh", source="lead_tasks/lead_prompt_builder.py",
    ),
    Endpoint(
        path="ai/intent", name="DetectIntent", tag="AI",
        summary="Detect buying intent in a message",
        description="Returns `High` for words like price/buy/demo/quote, `Medium` for details/brochure, otherwise `Low`.",
        request={"message": text(allow_blank=True)},
        response={"intent": serializers.ChoiceField(choices=["High", "Medium", "Low"])},
        handler=lambda d: {"intent": t.lead_intent.detect_intent(d["message"])},
        example={"message": "What is the price of your plan?"},
        author="Sivanesh", source="lead_tasks/lead_intent.py",
    ),
    Endpoint(
        path="ai/keywords", name="ExtractKeywords", tag="AI",
        summary="Extract keywords from a message",
        request={"message": text(allow_blank=True)},
        response={"keywords": serializers.ListField(child=serializers.CharField())},
        handler=lambda d: {"keywords": t.lead_keywords.extract_keywords(d["message"])},
        example={"message": "Please share pricing and pricing plans!"},
        author="Sivanesh", source="lead_tasks/lead_keywords.py",
    ),
    Endpoint(
        path="ai/sentiment", name="NoteSentiment", tag="AI",
        summary="Check the sentiment of a lead note",
        request={"note": text(allow_blank=True)},
        response={"sentiment": serializers.ChoiceField(choices=["Positive", "Negative", "Neutral"])},
        handler=lambda d: {"sentiment": t.lead_sentiment.get_sentiment(d["note"])},
        example={"note": "Very interested, the demo was great!"},
        author="Aravind", source="lead_tasks/lead_sentiment.py",
    ),
    Endpoint(
        path="ai/urgency", name="DetectUrgency", tag="AI",
        summary="Detect urgency in a message",
        request={"message": text(allow_blank=True)},
        response={"urgency": serializers.ChoiceField(choices=["High", "Medium", "Low"])},
        handler=lambda d: {"urgency": t.lead_urgency.urgency(d["message"])},
        example={"message": "Need a demo ASAP"},
        source="lead_tasks/lead_urgency.py",
    ),
    # ----------------------------------------------------------- Scoring
    Endpoint(
        path="scoring/score", name="ScoreLead", tag="Scoring",
        summary="Score a lead (0-100)",
        request={
            "name": text(MAX_SHORT),
            "email": text(254, allow_blank=True),
            "phone": text(30, allow_blank=True),
            "budget": serializers.IntegerField(min_value=0),
            "source": text(MAX_SHORT),
        },
        response={"score": serializers.IntegerField()},
        handler=lambda d: {"score": t.lead_score.calculate_score(d)},
        example={"name": "Ravi", "email": "ravi@example.com", "phone": "9000000001", "budget": 80000, "source": "referral"},
        source="lead_tasks/lead_score.py",
    ),
    Endpoint(
        path="scoring/category", name="ClassifyLead", tag="Scoring",
        summary="Classify a score as Hot, Warm or Cold",
        description="70 and above is `Hot`, 40-69 is `Warm`, below 40 is `Cold`.",
        request={"score": serializers.IntegerField(min_value=0, max_value=100)},
        response={"category": serializers.ChoiceField(choices=["Hot", "Warm", "Cold"])},
        handler=lambda d: {"category": t.lead_category.classify_lead(d["score"])},
        example={"score": 72},
        source="lead_tasks/lead_category.py",
    ),
    Endpoint(
        path="scoring/status-move", name="StatusMove", tag="Scoring",
        summary="Check if a lead can move to a new status",
        request={
            "current": serializers.ChoiceField(choices=ALLOWED_STATUSES),
            "new": serializers.ChoiceField(choices=ALLOWED_STATUSES),
        },
        response={
            "allowed": serializers.BooleanField(),
            "next_options": serializers.ListField(child=serializers.CharField()),
        },
        handler=lambda d: {
            "allowed": t.lead_status_flow.can_move(d["current"], d["new"]),
            "next_options": list(t.lead_status_flow.ALLOWED[d["current"]]),
        },
        example={"current": "Contacted", "new": "Qualified"},
        author="Hari", source="lead_tasks/lead_status_flow.py",
    ),
    Endpoint(
        path="scoring/follow-up-date", name="FollowUpDate", tag="Scoring",
        summary="Work out the next follow-up date",
        description="Hot leads: +1 day, Warm: +3 days, Cold: +7 days. `start_date` defaults to today.",
        request={
            "category": serializers.ChoiceField(choices=["Hot", "Warm", "Cold"]),
            "start_date": serializers.DateField(required=False),
        },
        response={"follow_up_date": serializers.DateField()},
        handler=lambda d: {
            "follow_up_date": t.lead_followup_date.get_followup_date(
                d["category"], d.get("start_date") or date.today()
            ).isoformat()
        },
        example={"category": "Warm", "start_date": "2026-11-17"},
        source="lead_tasks/lead_followup_date.py",
    ),
    Endpoint(
        path="scoring/call-time", name="CallTime", tag="Scoring",
        summary="Is this a good hour to call?",
        description="Good hours are 10:00-17:59, except the 13:00 lunch hour.",
        request={"hour": serializers.IntegerField(min_value=0, max_value=23)},
        response={"good_time": serializers.BooleanField()},
        handler=lambda d: {"good_time": t.lead_call_time.is_good_call_time(d["hour"])},
        example={"hour": 15},
        source="lead_tasks/lead_call_time.py",
    ),
    Endpoint(
        path="scoring/lead-age", name="LeadAge", tag="Scoring",
        summary="How old is a lead?",
        description="Returns the age in days and a label: `New` (7 days or less), `Recent` (30 or less) or `Old`. `today` defaults to the current date.",
        request={"created": serializers.DateField(), "today": serializers.DateField(required=False)},
        response={"days": serializers.IntegerField(), "label": serializers.ChoiceField(choices=["New", "Recent", "Old"])},
        handler=lambda d: (lambda days: {"days": days, "label": t.lead_age.age_label(days)})(
            t.lead_age.days_since(d["created"], d.get("today") or date.today())
        ),
        validate=_check_age,
        example={"created": "2026-11-10", "today": "2026-11-17"},
        author="Banu", source="lead_tasks/lead_age.py",
    ),
    # ------------------------------------------------------ Data quality
    Endpoint(
        path="data/email-check", name="EmailCheck", tag="Data quality",
        summary="Validate an email address",
        request={"email": text(254, allow_blank=True)},
        response={"valid": serializers.BooleanField()},
        handler=lambda d: {"valid": t.lead_email_check.is_valid_email(d["email"])},
        example={"email": "ravi@example.com"},
        author="Banu", source="lead_tasks/lead_email_check.py",
    ),
    Endpoint(
        path="data/phone-check", name="PhoneCheck", tag="Data quality",
        summary="Clean and validate a phone number",
        description="Removes spaces, dashes and a `+91` prefix, then checks for 10 digits.",
        request={"phone": text(30, allow_blank=True)},
        response={"cleaned": serializers.CharField(), "valid": serializers.BooleanField()},
        handler=lambda d: (lambda c: {"cleaned": c, "valid": t.lead_phone_check.is_valid_phone(c)})(
            t.lead_phone_check.clean_phone(d["phone"])
        ),
        example={"phone": "+91-90000-00001"},
        author="Charan", source="lead_tasks/lead_phone_check.py",
    ),
    Endpoint(
        path="data/name-format", name="NameFormat", tag="Data quality",
        summary="Format a name and get initials",
        request={"name": text(MAX_SHORT, allow_blank=True)},
        response={"formatted": serializers.CharField(), "initials": serializers.CharField()},
        handler=lambda d: {
            "formatted": t.lead_name_format.format_name(d["name"]),
            "initials": t.lead_name_format.get_initials(d["name"]),
        },
        example={"name": "  rAvi   kumar "},
        source="lead_tasks/lead_name_format.py",
    ),
    Endpoint(
        path="data/city", name="NormalizeCity", tag="Data quality",
        summary="Normalise a city name",
        description="Maps old names (Bangalore, Bombay, Madras, Vizag) to current ones and title-cases the rest.",
        request={"city": text(MAX_SHORT, allow_blank=True)},
        response={"city": serializers.CharField()},
        handler=lambda d: {"city": t.lead_city_normalize.normalize_city(d["city"])},
        example={"city": "  bangalore "},
        author="Charan", source="lead_tasks/lead_city_normalize.py",
    ),
    Endpoint(
        path="data/budget", name="FormatBudget", tag="Data quality",
        summary="Format a budget in rupees (L / Cr)",
        request={"amount": serializers.IntegerField(min_value=0, max_value=10**15)},
        response={"formatted": serializers.CharField()},
        handler=lambda d: {"formatted": t.lead_budget_format.format_budget(d["amount"])},
        example={"amount": 450000},
        source="lead_tasks/lead_budget_format.py",
    ),
    Endpoint(
        path="data/required-fields", name="RequiredFields", tag="Data quality",
        summary="List missing required fields",
        description="Required fields are name, email, phone and source. Blank values count as missing.",
        request={"lead": serializers.DictField(child=text(500, allow_blank=True))},
        response={
            "missing": serializers.ListField(child=serializers.CharField()),
            "complete": serializers.BooleanField(),
        },
        handler=lambda d: (lambda m: {"missing": m, "complete": not m})(
            t.lead_required_fields.missing_fields(d["lead"])
        ),
        validate=_check_lead_dict,
        example={"lead": {"name": "Sita", "email": "", "phone": "9000000002"}},
        source="lead_tasks/lead_required_fields.py",
    ),
    Endpoint(
        path="data/duplicates", name="FindDuplicates", tag="Data quality",
        summary="Find duplicate emails",
        description="Case-insensitive. Each duplicate is listed once, lower-cased.",
        request={"emails": items(text(254))},
        response={"duplicates": serializers.ListField(child=serializers.CharField())},
        handler=lambda d: {"duplicates": t.lead_duplicates.find_duplicates(d["emails"])},
        example={"emails": ["ravi@example.com", "sita@example.com", "RAVI@example.com"]},
        author="Manoj Kumar", source="lead_tasks/lead_duplicates.py",
    ),
    Endpoint(
        path="data/csv-row", name="ParseCsvRow", tag="Data quality",
        summary="Parse a `name, email, phone` CSV row",
        request={"row": text(1000)},
        response={"valid": serializers.BooleanField(), "lead": serializers.DictField(allow_null=True)},
        handler=lambda d: (lambda r: {"valid": r is not None, "lead": r})(t.lead_csv_parse.parse_row(d["row"])),
        example={"row": "Ravi, ravi@example.com, 9000000001"},
        author="Manoj Kumar", source="lead_tasks/lead_csv_parse.py",
    ),
    Endpoint(
        path="data/short-note", name="ShortenNote", tag="Data quality",
        summary="Shorten a note to a few words",
        request={"note": text(allow_blank=True), "max_words": serializers.IntegerField(min_value=1, max_value=100, default=5)},
        response={"note": serializers.CharField()},
        handler=lambda d: {"note": t.lead_short_note.shorten(d["note"], d["max_words"])},
        example={"note": "Customer wants a demo next Monday morning at office", "max_words": 5},
        author="Aravind", source="lead_tasks/lead_short_note.py",
    ),
    Endpoint(
        path="data/next-lead-id", name="NextLeadId", tag="Data quality",
        summary="Generate the next lead ID",
        description="Pass the existing IDs (format `LEAD-0001`). Returns the next one.",
        request={"ids": items(serializers.RegexField(r"^LEAD-\d{1,9}$", max_length=14), allow_empty=True)},
        response={"next_id": serializers.CharField()},
        handler=lambda d: {"next_id": t.lead_id_generator.next_lead_id(d["ids"])},
        example={"ids": ["LEAD-0001", "LEAD-0007", "LEAD-0003"]},
        source="lead_tasks/lead_id_generator.py",
    ),
    # --------------------------------------------------- Lists & reports
    Endpoint(
        path="leads/search", name="SearchLeads", tag="Lists & reports",
        summary="Search leads by name or email",
        request={"leads": items(NameEmailLead()), "text": text(MAX_SHORT, allow_blank=True)},
        response={"results": serializers.ListField(child=serializers.DictField())},
        handler=lambda d: {"results": t.lead_search.search_leads(d["leads"], d["text"])},
        example={
            "leads": [{"name": "Ravi Kumar", "email": "ravi@example.com"}, {"name": "Sita Devi", "email": "sita@example.com"}],
            "text": "ravi",
        },
        author="Banu", source="lead_tasks/lead_search.py",
    ),
    Endpoint(
        path="leads/sort", name="SortLeads", tag="Lists & reports",
        summary="Sort leads by score, then name",
        request={"leads": items(ScoredLead())},
        response={"leads": serializers.ListField(child=serializers.DictField())},
        handler=lambda d: {"leads": t.lead_sort.sort_leads(d["leads"])},
        example={"leads": [{"name": "Ravi", "score": 72}, {"name": "Sita", "score": 91}, {"name": "Arjun", "score": 72}]},
        author="Vandhana", source="lead-tasks/lead_sort.py",
    ),
    Endpoint(
        path="leads/priority", name="PriorityList", tag="Lists & reports",
        summary="Priority list: who to call first",
        request={"leads": items(ScoredLead(), min_length=1)},
        response={"leads": serializers.ListField(child=serializers.DictField()), "call_first": serializers.CharField()},
        handler=lambda d: (lambda s: {"leads": s, "call_first": s[0]["name"]})(
            t.lead_priority_list.sort_leads(d["leads"])
        ),
        example={"leads": [{"name": "Ravi", "score": 85}, {"name": "John", "score": 95}]},
        author="Vandhana", source="lead-tasks/lead-priority-list.py",
    ),
    Endpoint(
        path="leads/assign", name="AssignLeads", tag="Lists & reports",
        summary="Assign leads to reps round-robin",
        request={"leads": items(text(MAX_SHORT)), "reps": items(text(MAX_SHORT), min_length=1, max_length=100)},
        response={"assignments": serializers.DictField(child=serializers.ListField(child=serializers.CharField()))},
        handler=lambda d: {"assignments": t.lead_assign.assign_leads(d["leads"], d["reps"])},
        example={"leads": ["Ravi", "Sita", "John", "Meena", "Arjun"], "reps": ["Asha", "Vikram"]},
        author="Vandhana", source="lead-tasks/lead_assign.py",
    ),
    Endpoint(
        path="reports/sources", name="SourceCount", tag="Lists & reports",
        summary="Count leads per source",
        request={"sources": items(text(MAX_SHORT), min_length=1, max_length=10000)},
        response={"counts": serializers.DictField(child=serializers.IntegerField()), "top_source": serializers.CharField()},
        handler=lambda d: (lambda c: {"counts": c, "top_source": t.lead_source_count.top_source(c)})(
            t.lead_source_count.count_sources(d["sources"])
        ),
        example={"sources": ["website", "referral", "website", "google"]},
        author="Mounika", source="lead_tasks/lead_source_count.py",
    ),
    Endpoint(
        path="reports/conversion-rate", name="ConversionRate", tag="Lists & reports",
        summary="Conversion rate as a percentage",
        request={"converted": serializers.IntegerField(min_value=0), "total": serializers.IntegerField(min_value=0)},
        response={"rate": serializers.FloatField()},
        handler=lambda d: {"rate": t.lead_conversion_rate.conversion_rate(d["converted"], d["total"])},
        validate=_check_conversion,
        example={"converted": 18, "total": 120},
        author="Mounika", source="lead_tasks/lead_conversion_rate.py",
    ),
]
