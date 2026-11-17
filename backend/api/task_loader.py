"""Load the team's lead task modules so the API can call their functions.

The task files are imported by file path because:
  * lead_tasks/ has no __init__.py, and
  * lead-tasks/ (with a hyphen) is not a valid Python package name.

Several task files print sample output at import time (no
`if __name__ == "__main__"` guard). That output is swallowed here so it does
not end up in the server log. The task files themselves are not modified.
"""

import contextlib
import importlib.util
import io
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load(relative_path: str):
    path = BACKEND_DIR / relative_path
    module_name = "leadtask_" + path.stem.replace("-", "_")
    spec = importlib.util.spec_from_file_location(module_name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load task module {relative_path}")
    module = importlib.util.module_from_spec(spec)
    with contextlib.redirect_stdout(io.StringIO()):
        spec.loader.exec_module(module)
    return module


# AI
ai_reply_clean = _load("lead_tasks/ai_reply_clean.py")
lead_prompt_builder = _load("lead_tasks/lead_prompt_builder.py")
lead_intent = _load("lead_tasks/lead_intent.py")
lead_keywords = _load("lead_tasks/lead_keywords.py")
lead_sentiment = _load("lead_tasks/lead_sentiment.py")
lead_urgency = _load("lead_tasks/lead_urgency.py")

# Scoring & workflow
lead_score = _load("lead_tasks/lead_score.py")
lead_category = _load("lead_tasks/lead_category.py")
lead_status_flow = _load("lead_tasks/lead_status_flow.py")
lead_followup_date = _load("lead_tasks/lead_followup_date.py")
lead_call_time = _load("lead_tasks/lead_call_time.py")
lead_age = _load("lead_tasks/lead_age.py")

# Data quality
lead_email_check = _load("lead_tasks/lead_email_check.py")
lead_phone_check = _load("lead_tasks/lead_phone_check.py")
lead_name_format = _load("lead_tasks/lead_name_format.py")
lead_city_normalize = _load("lead_tasks/lead_city_normalize.py")
lead_budget_format = _load("lead_tasks/lead_budget_format.py")
lead_required_fields = _load("lead_tasks/lead_required_fields.py")
lead_duplicates = _load("lead_tasks/lead_duplicates.py")
lead_csv_parse = _load("lead_tasks/lead_csv_parse.py")
lead_short_note = _load("lead_tasks/lead_short_note.py")
lead_id_generator = _load("lead_tasks/lead_id_generator.py")

# Lists & reports
lead_search = _load("lead_tasks/lead_search.py")
lead_sort = _load("lead-tasks/lead_sort.py")
lead_priority_list = _load("lead-tasks/lead-priority-list.py")
lead_assign = _load("lead-tasks/lead_assign.py")
lead_source_count = _load("lead_tasks/lead_source_count.py")
lead_conversion_rate = _load("lead_tasks/lead_conversion_rate.py")
