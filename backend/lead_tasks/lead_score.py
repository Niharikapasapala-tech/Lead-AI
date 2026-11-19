
leads = [
    {"name": "Ravi", "email": "ravi@gmail.com", "phone": "9876543210", "budget": 80000, "source": "referral"},
    {"name": "Sita", "email": "sita@gmail.com", "phone": "", "budget": 20000, "source": "website"},
    {"name": "John", "email": "", "phone": "9123456789", "budget": 60000, "source": "website"},
]



def calculate_score(lead):
    score = 0

    if lead.get("email"):
        score += 20

    if lead.get("phone"):
        score += 20

    if lead.get("budget", 0) > 50000:
        score += 30

    if lead.get("source") == "referral":
        score += 30

    return score



for lead in leads:
    print(f'{lead["name"]} -> {calculate_score(lead)}')
