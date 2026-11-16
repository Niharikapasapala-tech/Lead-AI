# lead_tasks/lead_sort.py
# Task: Lead sorter | Author: Vandhana

def sort_leads(leads):
    return sorted(leads, key=lambda l: (-l["score"], l["name"]))


if __name__ == "__main__":

    leads = [
        {"name": "Ravi", "score": 72},
        {"name": "Sita", "score": 91},
        {"name": "Arjun", "score": 72},
        {"name": "Meena", "score": 45}
    ]

    sorted_leads = sort_leads(leads)

    for position, lead in enumerate(sorted_leads, 1):
        print(f"{position}. {lead['name']} ({lead['score']})")