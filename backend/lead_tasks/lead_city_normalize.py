# lead_tasks/lead_city_normalize.py
# Task: Lead city normalizer  |  Author: Charan

ALIASES = {
    "bangalore": "Bengaluru",
    "bombay": "Mumbai",
    "madras": "Chennai",
    "vizag": "Visakhapatnam",
}


def normalize_city(city):
    cleaned = city.strip().lower()

    if cleaned in ALIASES:
        return ALIASES[cleaned]

    return cleaned.title()


if __name__ == "__main__":
    cities = ["  bangalore ", "HYDERABAD", "Bombay", "vizag", "new delhi"]
    for c in cities:
        print(normalize_city(c))