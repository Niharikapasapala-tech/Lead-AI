# lead_tasks/lead_intent.py
# Task: Lead Intent Detector | Author: Sivanesh

HIGH = ["price", "buy", "demo", "quote"]

MEDIUM = ["details", "information", "brochure"]


def detect_intent(message):

    message = message.lower()

    for word in HIGH:
        if word in message:
            return "High"

    for word in MEDIUM:
        if word in message:
            return "Medium"

    return "Low"


# For testing the function, you can run this script directly. It will print the intent for a few sample messages.

'''
if __name__ == "__main__":

    messages = [
        "What is the price of your plan?",
        "Please send me a brochure",
        "Hello there",
        "I want to BUY now"
    ]

    for message in messages:
        intent = detect_intent(message)
        print(f"{message} -> {intent}")
'''