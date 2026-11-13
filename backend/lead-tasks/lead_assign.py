# lead_tasks/lead_assign.py
# Task: Round-robin lead assigner | Author: Vandhana
def assign_leads(leads, reps):
    assignments = {rep: [] for rep in reps}

    for i, lead in enumerate(leads):
        rep = reps[i % len(reps)]
        assignments[rep].append(lead)

    return assignments


leads = ["Ravi", "Sita", "John", "Meena", "Arjun"]
reps = ["Asha", "Vikram"]

result = assign_leads(leads, reps)

for rep in reps:
    lead_names = ", ".join(result[rep])
    count = len(result[rep])
    print(f"{rep}: {lead_names} ({count})")