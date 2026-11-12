def classify_lead(score):
    if score >= 70:
        return "Hot"
    if score >= 40:
        return "Warm"
    return "Cold"


scores = [85, 70, 55, 40, 39, 10]
counts = {"Hot": 0, "Warm": 0, "Cold": 0}

for score in scores:
    category = classify_lead(score)
    print(f"{score} -> {category}")
    counts[category] += 1

for category, count in counts.items():
    print(f"{category}: {count}")