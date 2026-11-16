REQUIRED = ["name", "email", "phone", "source"]


def missing_fields(lead):
    """Return the required fields that are absent or blank, in REQUIRED order."""
    return [field for field in REQUIRED if lead.get(field, "").strip() == ""]


leads = [
    {"name": "Ravi", "email": "ravi@gmail.com", "phone": "9876543210", "source": "Website"},
    {"name": "Sita", "email": "", "phone": "9123456789"},
    {"name": " ", "email": "john@yahoo.com", "phone": "9000000000", "source": "Ads"},
]

for lead in leads:
    name = lead.get("name", "").strip() or "(no name)"
    missing = missing_fields(lead)
    if missing:
        print(f"{name} -> Missing: {', '.join(missing)}")
    else:
        print(f"{name} -> OK")