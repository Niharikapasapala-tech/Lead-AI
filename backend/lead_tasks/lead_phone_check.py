# lead_tasks/lead_phone_check.py
# Task: Lead phone number cleaner | Author: Charan

def clean_phone(phone):
    # Remove all spaces and dashes
    phone = phone.replace(" ", "").replace("-", "")
    # If the result starts with +91, remove the first 3 characters
    if phone.startswith("+91"):
        phone = phone[3:]
    return phone

def is_valid_phone(phone):
    # Return True only if length is 10 and all characters are digits
    return len(phone) == 10 and phone.isdigit()

if __name__ == "__main__":
    phones = ["98765 43210", "+91-98765-43210", "12345", "98765abcde"]
    
    for original in phones:
        cleaned = clean_phone(original)
        valid_status = "Valid" if is_valid_phone(cleaned) else "Invalid"
        print(f"{original} -> {cleaned} -> {valid_status}")

