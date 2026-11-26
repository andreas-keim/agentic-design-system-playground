# ConfidenceBadge Guidelines

- Translate raw model confidence into three actionable zones (`high` > 90%, `medium` 60-90%, `low` < 60%) instead of exposing uncalibrated percentages as primary labels.
- Keep the trigger compact at row or field level; reveal local feature attribution (`reason` and `signals`) on demand via the accessible popover.
- Never auto-fill or suggest values in the `low` zone; instruct the user to enter data manually.
