
import csv
import io

from .serializers import LeadSerializer

HEADER = ["name", "email", "phone", "company", "source", "city", "budget"]
MAX_ROWS = 500
MAX_BYTES = 1024 * 1024


def import_leads(file, owner, save_lead):
    if not file.name.lower().endswith(".csv") or file.size > MAX_BYTES:
        raise ValueError("Upload a .csv file up to 1 MB.")

    text = file.read().decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))

    if not reader.fieldnames or "name" not in [
        h.strip().lower() for h in reader.fieldnames
    ]:
        raise ValueError(
            "The first row must be the header: " + ",".join(HEADER)
        )

    created = 0
    errors = []

    seen = set(
        e.lower()
        for e in owner.leads.exclude(email="").values_list("email", flat=True)
    )

    for i, row in enumerate(reader, start=2):
        if i - 1 > MAX_ROWS:
            errors.append({
                "row": i,
                "errors": {"detail": ["Row limit is 500."]}
            })
            break

        data = {
            k.strip().lower(): (v or "").strip()
            for k, v in row.items() if k
        }
        data = {
            k: v for k, v in data.items()
            if k in HEADER and v != ""
        }

        email = data.get("email", "").lower()

        if email and email in seen:
            errors.append({
                "row": i,
                "errors": {"email": ["Duplicate email."]}
            })
            continue

        serializer = LeadSerializer(data=data)

        if not serializer.is_valid():
            errors.append({"row": i, "errors": serializer.errors})
            continue

        save_lead(serializer)
        created += 1

        if email:
            seen.add(email)

    return {
        "created": created,
        "skipped": len(errors),
        "errors": errors
    }
