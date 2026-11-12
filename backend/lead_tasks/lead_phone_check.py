# lead_tasks/lead_phone_check.py
# Task: Lead phone number cleaner | Author: charan  

def clean_phone(phone):
    # Remove all spaces and dashes
    return phone.replace(" ", "").replace("-", "")

def is_valid_phone(phone):
    # Return True only if length is 10 and all characters are digits
    return len(phone) == 10 and phone.isdigit()

if __name__ == "__main__":
    phones = ["98765 43210", "+91-98765-43210", "12345", "98765abcde"]
    
    for original in phones:
        cleaned = clean_phone(original)
        
        # If the result starts with +91, remove the first 3 characters
        if cleaned.startswith("+91"):
            cleaned = cleaned[3:]
            
        valid_status = "Valid" if is_valid_phone(cleaned) else "Invalid"
        print(f"{original} -> {cleaned} -> {valid_status}")
