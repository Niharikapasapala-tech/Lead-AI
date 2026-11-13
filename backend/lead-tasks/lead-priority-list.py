# lead_tasks/lead-piority-list.py
# Task: Lead priority list| Author: Vandhana

def sort_leads(leads):
    return sorted(
        leads,
        key=lambda lead: lead["score"],
        reverse=True
    )


leads = [
    {"name": "Ravi", "score": 85},
    {"name": "Sita", "score": 40},
    {"name": "John", "score": 95},
    {"name": "Meena", "score": 60},
]

sorted_leads = sort_leads(leads)

for rank, lead in enumerate(sorted_leads, start=1):
    print(f"{rank}. {lead['name']} - {lead['score']}")

print(f"Top lead to call first: {sorted_leads[0]['name']}")
