
from datetime import date

from .models import Lead
from api import task_loader


def score_and_category(data):
    """
    Use the team's scoring and category tasks.
    """

    lead_data = {
        "name": data.get("name", ""),
        "email": data.get("email", ""),
        "phone": data.get("phone", ""),
        "budget": data.get("budget") or 0,
        "source": data.get("source", ""),
    }

    score = task_loader.lead_score.calculate_score(lead_data)

    category = task_loader.lead_category.classify_lead(score)

    return score, category


def can_move(current_status, new_status):
    """
    Use the team's status flow task.
    """

    return task_loader.lead_status_flow.can_move(
        current_status,
        new_status,
    )


def normalize_city(city):
    """
    Normalize city using the team's task.
    """

    if not city:
        return ""

    return task_loader.lead_city_normalize.normalize_city(city)


def get_default_followup_date(category):
    """
    Calculate follow-up date based on lead category.
    """

    return task_loader.lead_followup_date.get_followup_date(
        category,
        date.today(),
    )


def next_lead_code():
    """
    Generate the next lead ID using the team's ID generator.
    """

    existing_ids = list(
        Lead.objects.values_list("lead_code", flat=True)
    )

    return task_loader.lead_id_generator.next_lead_id(existing_ids)
