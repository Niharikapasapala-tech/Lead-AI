# lead_tasks/lead_short_note.py
# Task: Lead note shortener | Author: Aravind

def shorten(note, max_words=5):
    words = note.split()

    if len(words) <= max_words:
        return note

    return " ".join(words[:max_words]) + "..."




if __name__ == "__main__":
    # Test data
    notes = [
        "Customer wants a demo next Monday morning at office",
        "Call back later",
        "Interested in the yearly plan only"
    ]

    # Print shortened notes
    for note in notes:
        print(shorten(note))