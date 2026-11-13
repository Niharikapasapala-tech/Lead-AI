# lead_tasks/lead_status_flow.py
# Task: Lead status flow checker | Author: Hari

ALLOWED = {
    "New": ["Contacted"],
    "Contacted": ["Qualified", "Lost"],
    "Qualified": ["Won", "Lost"],
    "Won": [],
    "Lost": [],
}


def can_move(current, new):
    return new in ALLOWED.get(current, [])


if __name__ == "__main__":
    moves = [("New", "Contacted"), ("New", "Won"), ("Contacted", "Lost"),
             ("Qualified", "Won"), ("Won", "New")]

    for current, new in moves:
        result = "Allowed" if can_move(current, new) else "Not allowed"
        print(f"{current} -> {new}: {result}")