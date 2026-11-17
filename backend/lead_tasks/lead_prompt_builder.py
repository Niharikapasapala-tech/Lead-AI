# lead_tasks/lead_prompt_builder.py
# Task: AI Prompt Builder | Author: Sivanesh


def build_prompt(lead):

    prompt = (
        "You are a sales assistant.\n"
        f"Lead name: {lead['name']}\n"
        f"Source: {lead['source']}\n"
        f"Message: {lead['message']}\n"
        "Suggest one next step in one short sentence."
    )

    return prompt


if __name__ == "__main__":

    leads = [
        {
            "name": "Ravi",
            "source": "Website",
            "message": "Need pricing for 10 users"
        },
        {
            "name": "Sita",
            "source": "Instagram",
            "message": "Do you offer a free trial?"
        }
    ]

    for lead in leads:
        print(build_prompt(lead))
        print("---")