# lead_tasks/lead_phone_check.py
# Task: Lead phone number cleaner | Author: Charan

def clean_phone(phone):
    phone = phone.replace(" ", "").replace("-", "")
    if phone.startswith("+91"):
        phone = phone[3:]
    return phone

def is_valid_phone(phone):
    return len(phone) == 10 and phone.isdigit()

if __name__ == "__main__":
    phones = ["98765 43210", "+91-98765-43210", "12345", "98765abcde"]
    for original in phones:
        cleaned = clean_phone(original)
        status = "Valid" if is_valid_phone(cleaned) else "Invalid"
        print(f"{original} -> {cleaned} -> {status}")