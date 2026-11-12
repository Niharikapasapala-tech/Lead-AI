def is_valid_email(email):

    # Check whether email contains spaces
    if " " in email:
        return False

    # Check whether email contains exactly one @
    if email.count("@") != 1:
        return False

    # Split email into two parts
    parts = email.split("@")

    # Check whether the first part is empty
    if parts[0] == "":
        return False

    # Check whether the second part contains a dot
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

    # Check and print results
    for email in emails:
        if is_valid_email(email):
            print(f"{email} -> Valid")
        else:
            print(f"{email} -> Invalid")