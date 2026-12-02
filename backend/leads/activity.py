from .models import LeadActivity


def log_activity(lead, type, message, **meta):
    return LeadActivity.objects.create(
        lead=lead,
        type=type,
        message=message[:300],
        meta=meta,
    )