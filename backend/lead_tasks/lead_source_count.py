# lead_tasks/lead_source_count.py
# Task: Lead source counter  |  Author: Mounika

def count_sources(sources):
    counts = {}
    for s in sources:
        counts[s] = counts.get(s, 0) + 1
    return counts

def top_source(counts):
    return max(counts, key=counts.get)

if __name__ == "__main__":
    sources = ["website", "referral", "website", "facebook",
               "website", "referral", "google"]
    counts = count_sources(sources)
    for source, n in counts.items():
        print(f"{source}: {n}")
    print(f"Top source: {top_source(counts)}")