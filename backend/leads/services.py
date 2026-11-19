
from django.db.models import Max

from .models import Lead


def next_lead_code():

    last_code = (
        Lead.objects
        .aggregate(max_code=Max("lead_code"))
        ["max_code"]
    )

    if not last_code:
        next_number = 1
    else:
        next_number = int(last_code.split("-")[1]) + 1

    return f"LEAD-{next_number:04d}"


def score_and_category(data):

    # Temporary scoring example.
    # Replace with your actual lead_score and lead_category tasks.

    score = 0

    if data.get("name"):
        score += 10

    if data.get("email"):
        score += 20

    if data.get("phone"):
        score += 20

    if data.get("company"):
        score += 10

    if data.get("budget"):
        score += 20

    if data.get("source"):
        score += 10

    score = min(score, 100)

    if score >= 70:
        category = Lead.Category.HOT
    elif score >= 40:
        category = Lead.Category.WARM
    else:
        category = Lead.Category.COLD

    return score, category


def can_move(current_status, new_status):

    allowed_transitions = {
        "New": ["Contacted"],
        "Contacted": ["Qualified", "Lost"],
        "Qualified": ["Won", "Lost"],
        "Won": [],
        "Lost": [],
    }

    return new_status in allowed_transitions.get(
        current_status, []
    )
