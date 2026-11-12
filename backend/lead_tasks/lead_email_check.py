# lead_tasks/lead_email_check.py
# Task: Lead email validator | Author: Banu

def is_valid_email(email):

    if " " in email:
        return False

    if email.count("@") != 1:
        return False

    parts = email.split("@")

    if parts[0] == "":
        return False

    if "." not in parts[1]:
        return False

    return True


if __name__ == "__main__":

    # Test email addresses
    emails = [
        "ravi@gmail.com",
        "ravi.gmail.com",
        "ravi@@gmail.com",
        "ravi @gmail.com",
        "@gmail.com",
        "sita@company"
    ]

    for email in emails:
        if is_valid_email(email):
            print(f"{email} -> Valid")
        else:
            print(f"{email} -> Invalid")