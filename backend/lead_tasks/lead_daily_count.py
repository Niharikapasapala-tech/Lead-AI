# Task: Leads-per-day counter
# Author: Mounika

def count_per_day(dates):
    counts = {}

    for date in dates:
        if date in counts:
            counts[date] += 1
        else:
            counts[date] = 1

    for date in sorted(counts):
        print(f"{date}: {counts[date]}")

    total = sum(counts.values())
    print(f"Total: {total}")


if __name__ == "__main__":
    dates = [
        "2026-11-14",
        "2026-11-12",
        "2026-11-14",
        "2026-11-13",
        "2026-11-14",
        "2026-11-12"
    ]

    count_per_day(dates)