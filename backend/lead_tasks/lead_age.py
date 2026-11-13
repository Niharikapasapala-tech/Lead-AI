# lead_tasks/lead_age.py
# Task: Lead age calculator | Author: Banu

from datetime import date


def days_since(created, today):
    return (today - created).days


def age_label(days):
    if days <= 7:
        return "New"
    elif days <= 30:
        return "Recent"
    else:
        return "Old"


if __name__ == "__main__":

    today = date(2026, 11, 13)

    created_dates = [
        date(2026, 11, 10),
        date(2026, 10, 20),
        date(2026, 8, 1)
    ]

    for created in created_dates:
        days = days_since(created, today)
        label = age_label(days)

        print(f"{created} -> {days} days -> {label}")