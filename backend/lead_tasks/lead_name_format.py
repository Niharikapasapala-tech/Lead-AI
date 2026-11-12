
def format_name(name):
    words = name.split()
    formatted_words = [word.capitalize() for word in words]
    return " ".join(formatted_words)


def get_initials(name):
    formatted_name = format_name(name)
    return "".join(word[0] for word in formatted_name.split())


names = ["  rAvi   kumar ", "SITA", "John doe smith"]

for name in names:
    formatted = format_name(name)
    initials = get_initials(name)
    print(f"{formatted} ({initials})")
