# lead_tasks/ai_reply_clean.py
# Task: AI reply cleaner | Author: Aravind


def clean_reply(text):
    # Step 1: Remove leading and trailing whitespace
    t = text.strip()

    # Step 2: Remove the AI: prefix (case-insensitive)
    if t.lower().startswith("ai:"):
        t = t[3:]

    # Step 3: Replace multiple spaces with a single space
    t = " ".join(t.split())

    # Step 4: Return default message if nothing remains
    if not t:
        return "No suggestion"

    return t


# Test data
replies = [
    " AI: Call Ravi first today. ",
    "ai:Send the pricing PDF",
    "Follow up on Friday",
    " ",
    "AI: "
]


# Print each cleaned reply inside square brackets
if __name__ == "__main__":
    for reply in replies:
        result = clean_reply(reply)
        print(f"[{result}]")
