
# lead_tasks/lead_keywords.py
# Task: Lead Message Keyword Extractor | Author: Sivanesh

STOP = [
    "i", "a", "the", "is", "to", "for", "and",
    "me", "my", "of", "we", "need", "want", "please"
]


def extract_keywords(message):

    message = message.lower()

    for char in ".,!?":
        message = message.replace(char, " ")

    words = message.split()

    stop_words = set(STOP)
    seen = set()
    keywords = []

    for word in words:

        if (
            word not in stop_words
            and len(word) > 2
            and word not in seen
        ):
            keywords.append(word)
            seen.add(word)

    return keywords


# For Console Testing the function

'''
if __name__ == "__main__": 

    messages = [
        "I need a CRM for my sales team.",
        "Please share pricing and pricing plans!",
        "Is the mobile app free?"
    ]

    for message in messages:
        keywords = extract_keywords(message)
        print(f"{message} -> {', '.join(keywords)}")
'''