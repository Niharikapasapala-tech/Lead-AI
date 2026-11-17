
def is_good_call_time(hour):
    if hour == 13:
        return False

    return 10 <= hour < 18


if __name__ == "__main__":
    hours = [9, 10, 13, 15, 18]

    for hour in hours:
        result = "Call now" if is_good_call_time(hour) else "Wait"
        print(f"{hour}:00 -> {result}")
