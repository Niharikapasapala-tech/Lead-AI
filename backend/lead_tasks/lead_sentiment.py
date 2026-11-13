"""
# lead_tasks/lead_sentiment.py
# Task: Lead note sentiment checker | Author: Aravind
"""

POSITIVE = ["interested", "great", "good", "yes", "happy"]

NEGATIVE = ["not", "no", "expensive", "busy", "later"]


def get_sentiment(note):
    # Convert note to lowercase
    note = note.lower()

    # Remove punctuation
    note = (
        note.replace(".", "")
        .replace(",", "")
        .replace("!", "")
        .replace("?", "")
    )

    # Split note into words
    words = note.split()

    # Count positive and negative words
    positive_count = sum(1 for word in words if word in POSITIVE)
    negative_count = sum(1 for word in words if word in NEGATIVE)

    # Calculate sentiment score
    score = positive_count - negative_count

    # Determine sentiment
    if score > 0:
        return "Positive"
    elif score < 0:
        return "Negative"
    else:
        return "Neutral"


# Test data
notes = [
    "Very interested, the demo was great!",
    "Too expensive, call me later.",
    "Send the details.",
    "Good product but not now"
]

# Display results
for note in notes:
    print(f"{note} -> {get_sentiment(note)}")
