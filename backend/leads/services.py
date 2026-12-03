
import re
from datetime import date

from rest_framework.exceptions import NotFound, ValidationError

from .models import Callback, Lead
from api import task_loader
from django.db import transaction

from .activity import log_activity
from .models import Callback, Lead, LeadActivity

from django.utils import timezone
from closings.models import LeadClosing
from .models import LeadActivity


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

    # The team's generator expects LEAD-<number>. Codes in any other format
    # (for example LEAD-3B005206 from old/seed data) would crash it with a
    # ValueError, so only numeric codes are passed in.
    existing_ids = [
        code
        for code in Lead.objects.values_list("lead_code", flat=True)
        if re.fullmatch(r"LEAD-\d+", code or "")
    ]

    return task_loader.lead_id_generator.next_lead_id(existing_ids)


def create_callback(*, validated_data, user_id):
    lead = validated_data["lead"]

    if lead.owner.clerk_id != user_id:
        raise ValidationError(
            {"lead_id": "This lead does not belong to your account."}
        )

    with transaction.atomic():
        callback = Callback.objects.create(**validated_data)
        log_activity(
            lead,
            LeadActivity.Type.CALLBACK_ADDED,
            f"Callback scheduled for {callback.callback_date:%d %b %Y}",
        )

    return callback


def get_callback_for_user(*, callback_id, user_id):
    try:
        return Callback.objects.select_related("lead").get(
            callback_id=callback_id,
            lead__owner__clerk_id=user_id,
        )
    except Callback.DoesNotExist as exc:
        raise NotFound("Callback not found.") from exc


def update_callback(*, callback, validated_data, user_id):
    lead = validated_data.get("lead", callback.lead)

    if lead.owner.clerk_id != user_id:
        raise ValidationError(
            {"lead_id": "This lead does not belong to your account."}
        )

    for field, value in validated_data.items():
        setattr(callback, field, value)

    callback.save()
    return callback


def delete_callback(callback):
    callback.delete()

def list_callbacks_for_user(
    user_id,
    *,
    lead_id=None,
    status=None,
    date_from=None,
    date_to=None,
):
    queryset = Callback.objects.filter(
        lead__owner__clerk_id=user_id
    ).select_related("lead")

    if lead_id:
        if str(lead_id).isdigit():
            queryset = queryset.filter(lead_id=int(lead_id))
        else:
            queryset = queryset.filter(lead__lead_code=lead_id)

    if status:
        queryset = queryset.filter(callback_status=status)

    if date_from:
        queryset = queryset.filter(callback_date__gte=date_from)

    if date_to:
        queryset = queryset.filter(callback_date__lte=date_to)

    return queryset.order_by("callback_date", "callback_time")

def transfer_callback(*, callback, product):
    if callback.transferred_to_closing:
        raise ValidationError({"detail": "Callback already transferred."})

    with transaction.atomic():
        closing, _created = LeadClosing.objects.get_or_create(
            lead=callback.lead,
            defaults={"product": product},
        )

        callback.transferred_to_closing = True
        callback.transferred_at = timezone.now()
        callback.callback_status = "Completed"
        callback.save(update_fields=[
            "transferred_to_closing",
            "transferred_at",
            "callback_status",
            "updated_at",
        ])

        log_activity(
            callback.lead,
            LeadActivity.Type.TRANSFERRED,
            f"Moved to Closing: {product}",
            closing_id=str(closing.closing_id),
        )

    return callback, closing
