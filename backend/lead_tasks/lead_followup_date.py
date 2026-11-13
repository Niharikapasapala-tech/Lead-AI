from datetime import date, timedelta


def get_followup_date(category, start_date):
    """Calculate the follow-up date based on lead category."""

    followup_days = {
        "Hot": 1,
        "Warm": 3,
        "Cold": 7,
    }

    days = followup_days[category]

    return start_date + timedelta(days=days)


if __name__ == "__main__":

    categories = ["Hot", "Warm", "Cold"]
    start = date(2026, 11, 12)

    for category in categories:
        followup_date = get_followup_date(category, start)
        print(f"{category} -> {followup_date}")

    today_followup = get_followup_date("Hot", date.today())

    print(f"Hot lead from today -> {today_followup}")
