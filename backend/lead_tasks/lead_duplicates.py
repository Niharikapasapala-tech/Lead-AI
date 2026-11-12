# lead_tasks/lead_duplicates.py
# Task: Duplicate lead finder  |  Author: Manoj Kumar


def find_duplicates(emails):
    seen = set()
    duplicates = []

    for email in emails:
        cleaned = email.strip().lower()
        if cleaned in seen and cleaned not in duplicates:
            duplicates.append(cleaned)
        seen.add(cleaned)

    return duplicates


if __name__ == "__main__":
    emails = ["ravi@gmail.com", "sita@gmail.com", "RAVI@gmail.com",
              "john@yahoo.com", "sita@gmail.com"]

    duplicate_emails = find_duplicates(emails)
    print(f"Duplicate emails found: {len(duplicate_emails)}")
    for email in duplicate_emails:
        print(email)