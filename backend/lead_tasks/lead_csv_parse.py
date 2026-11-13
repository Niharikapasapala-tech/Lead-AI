# lead_tasks/lead_csv_parse.py
# Task: Lead CSV row parser  |  Author: Manoj Kumar


def parse_row(row):
    parts = [part.strip() for part in row.split(",")]
    if len(parts) != 3:
        return None
    return {
        "name": parts[0],
        "email": parts[1],
        "phone": parts[2],
    }


if __name__ == "__main__":
    rows = ["Ravi, ravi@gmail.com, 9876543210",
            "Sita,sita@gmail.com",
            "John,john@yahoo.com,9123456789"]

    valid_count = 0
    for row in rows:
        parsed = parse_row(row)
        if parsed is None:
            print(f"Skipped bad row: {row}")
        else:
            print(parsed)
            valid_count += 1

    print(f"Valid rows: {valid_count}")