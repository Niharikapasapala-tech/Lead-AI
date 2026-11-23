
import csv
import io

from rest_framework.exceptions import ValidationError

from .models import Lead


REQUIRED_COLUMNS = ["name"]

OPTIONAL_COLUMNS = [
    "email",
    "phone",
    "company",
    "source",
    "city",
    "budget",
    "status",
    "score",
    "category",
    "tags",
    "note",
    "follow_up_date",
]

ALLOWED_COLUMNS = REQUIRED_COLUMNS + OPTIONAL_COLUMNS


def lead_csv_parse(uploaded_file):
    """
    Parse uploaded CSV file.

    Returns:
        rows: List of dictionaries.
        errors: List of row-level parsing errors.
    """

    if not uploaded_file:
        raise ValidationError({
            "file": "CSV file is required."
        })

    try:
        content = uploaded_file.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValidationError({
            "file": "CSV must use UTF-8 encoding."
        })

    if not content.strip():
        raise ValidationError({
            "file": "CSV file is empty."
        })

    reader = csv.DictReader(io.StringIO(content))

    if not reader.fieldnames:
        raise ValidationError({
            "file": "CSV header row is missing."
        })

    headers = [
        header.strip().lower()
        for header in reader.fieldnames
        if header
    ]

    if len(headers) != len(reader.fieldnames):
        raise ValidationError({
            "file": "CSV contains an empty column name."
        })

    if len(headers) != len(set(headers)):
        raise ValidationError({
            "file": "CSV contains duplicate column names."
        })

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in headers
    ]

    if missing_columns:
        raise ValidationError({
            "file": (
                "Missing required columns: "
                + ", ".join(missing_columns)
            )
        })

    unknown_columns = [
        column
        for column in headers
        if column not in ALLOWED_COLUMNS
    ]

    if unknown_columns:
        raise ValidationError({
            "file": (
                "Unknown columns: "
                + ", ".join(unknown_columns)
            )
        })

    rows = []
    errors = []

    for row_number, values in enumerate(reader, start=2):

        if not any(
            value and value.strip()
            for value in values.values()
            if isinstance(value, str)
        ):
            continue

        normalized_row = {
            key.strip().lower(): (
                value.strip() if value else ""
            )
            for key, value in values.items()
            if key
        }

        normalized_row["_row_number"] = row_number

        rows.append(normalized_row)

    return rows, errors


def lead_duplicates(rows, owner):
    """
    Identify duplicate leads.

    Duplicate rules:
    1. Matching email within the same owner.
    2. Matching phone within the same owner.

    Returns:
        A dictionary mapping CSV row numbers to duplicate reasons.
    """

    duplicates = {}

    existing_leads = Lead.objects.filter(
        owner=owner
    )

    existing_emails = {
        email.lower()
        for email in existing_leads.exclude(
            email=""
        ).values_list("email", flat=True)
    }

    existing_phones = {
        phone.strip()
        for phone in existing_leads.exclude(
            phone=""
        ).values_list("phone", flat=True)
    }

    imported_emails = set()
    imported_phones = set()

    for row in rows:

        row_number = row["_row_number"]

        email = row.get("email", "").strip().lower()
        phone = row.get("phone", "").strip()

        reasons = []

        if email and email in existing_emails:
            reasons.append("Email already exists.")

        elif email and email in imported_emails:
            reasons.append("Email is duplicated in this CSV.")

        if phone and phone in existing_phones:
            reasons.append("Phone already exists.")

        elif phone and phone in imported_phones:
            reasons.append("Phone is duplicated in this CSV.")

        if email:
            imported_emails.add(email)

        if phone:
            imported_phones.add(phone)

        if reasons:
            duplicates[row_number] = reasons

    return duplicates
