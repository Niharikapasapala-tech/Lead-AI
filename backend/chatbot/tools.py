from datetime import date, timedelta

from django.db.models import Q
from langchain_core.tools import tool

from leads.models import Lead

FIELDS = (
    "lead_code",
    "name",
    "company",
    "city",
    "source",
    "status",
    "category",
    "score",
    "budget",
    "follow_up_date",
    "note",
)


def _row(lead):
    d = {f: getattr(lead, f) for f in FIELDS}
    d["follow_up_date"] = str(d["follow_up_date"] or "")
    d["note"] = (d["note"] or "")[:300]
    return d


def build_lead_tools(user_id: str):
    """Build the read-only lead tools scoped to a single signed-in user.

    Every tool starts from ``base`` — a queryset already filtered to the
    owner's leads — so the assistant can never read another user's rows.
    """
    base = Lead.objects.filter(owner__clerk_id=user_id)

    @tool
    def search_leads(
        query: str = "",
        status: str = "",
        category: str = "",
        limit: int = 5,
    ) -> list:
        """Find the user's leads by name, company, email or city. status: New, Contacted,
        Qualified, Won, Lost. category: Hot, Warm, Cold. Returns at most 10 leads."""
        limit = max(1, min(int(limit or 5), 10))
        qs = base
        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(company__icontains=query)
                | Q(email__icontains=query)
                | Q(city__icontains=query)
            )
        if status:
            qs = qs.filter(status=status)
        if category:
            qs = qs.filter(category=category)
        return [_row(lead) for lead in qs[:limit]]

    @tool
    def get_lead(lead_code: str) -> dict:
        """Full details of one lead by its code, e.g. LEAD-0001."""
        lead = base.filter(lead_code=lead_code).first()
        if not lead:
            return {"error": f"Lead {lead_code} not found."}
        return _row(lead)

    @tool
    def followups_due(due: str = "today") -> list:
        """Leads with a follow-up due: today, overdue or upcoming (next 7 days)."""
        today = date.today()
        qs = base.exclude(follow_up_date__isnull=True)
        due = (due or "today").lower()
        if due == "overdue":
            qs = qs.filter(follow_up_date__lt=today)
        elif due == "upcoming":
            qs = qs.filter(
                follow_up_date__gt=today,
                follow_up_date__lte=today + timedelta(days=7),
            )
        else:  # today
            qs = qs.filter(follow_up_date=today)
        return [_row(lead) for lead in qs[:10]]

    @tool
    def lead_stats() -> dict:
        """Counts by category and status, and the conversion rate."""
        from collections import Counter

        leads = list(base)
        total = len(leads)
        by_category = Counter(lead.category for lead in leads)
        by_status = Counter(lead.status for lead in leads)
        won = by_status.get(Lead.Status.WON, 0)
        conversion_rate = round((won / total) * 100, 1) if total else 0.0
        return {
            "total": total,
            "by_category": dict(by_category),
            "by_status": dict(by_status),
            "conversion_rate": conversion_rate,
        }

    return [search_leads, get_lead, followups_due, lead_stats]