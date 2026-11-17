# lead_tasks/lead_search.py
# Task: Lead search | Author: Banu

def search_leads(leads, text):
    search_text = text.strip().lower()

    matching_leads = [
        lead for lead in leads
        if search_text in lead["name"].lower()
        or search_text in lead["email"].lower()
    ]

    return matching_leads


if __name__ == "__main__":

    leads = [
        {"name": "Ravi Kumar", "email": "ravi@gmail.com"},
        {"name": "Sita Devi", "email": "sita@yahoo.com"},
        {"name": "John", "email": "john.k@gmail.com"}
    ]

    queries = ["ravi", "GMAIL", " devi ", "zzz"]

    for query in queries:
        results = search_leads(leads, query)

        names = ", ".join(lead["name"] for lead in results)

        if names:
            print(f"{query.strip()} -> {names}")
        else:
            print(f"{query.strip()} -> No match")