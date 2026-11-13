# Task: Conversion rate calculator
# Author: Mounika

def conversion_rate(converted, total):
    if total == 0:
        return 0.0
    return round(converted / total * 100, 1)


if __name__ == "__main__":
    pairs = [(120, 18), (50, 50), (0, 0), (30, 7)]

    for total, converted in pairs:
        rate = conversion_rate(converted, total)
        print(f"{converted}/{total} -> {rate}%")