
HIGH = ["urgent", "asap", "today", "immediately"]
MEDIUM = ["this week", "soon", "tomorrow"]


def urgency(message):
    m = message.lower()

    if any(word in m for word in HIGH):
        return "High"
    elif any(word in m for word in MEDIUM):
        return "Medium"
    else:
        return "Low"


if __name__ == "__main__":
    messages = [
        "Need a demo ASAP",
        "Can we talk this week?",
        "Just browsing",
        "Please call me today",
        "Send details tomorrow"
    ]

    for message in messages:
        print(f"{message} -> {urgency(message)}")
