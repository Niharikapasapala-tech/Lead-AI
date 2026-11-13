def format_budget(amount):
    if amount >= 10000000:
        return f"Rs. {round(amount / 10000000, 1)} Cr"
    elif amount >= 100000:
        return f"Rs. {round(amount / 100000, 1)} L"
    else:
        return f"Rs. {amount:,}"


amounts = [25000000, 450000, 100000, 75000, 999]

for amount in amounts:
    print(f"{amount} -> {format_budget(amount)}")