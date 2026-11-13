def make_lead_id(number):
    return "LEAD-" + str(number).zfill(4)


def next_lead_id(ids):
    if not ids:
        return make_lead_id(1)

    max_number = max(
        int(lead_id.split("-")[1])
        for lead_id in ids
    )

    return make_lead_id(max_number + 1)


# Test data
numbers = [1, 42, 1234]

existing_ids = [
    "LEAD-0001",
    "LEAD-0007",
    "LEAD-0003" ]

# Print generated IDs
for number in numbers:
    print(make_lead_id(number))

print("Next ID:", next_lead_id(existing_ids))