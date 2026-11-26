# ToolCallTracker Guidelines

- Always render an explicit live status pill (`role="status"`, `aria-live="polite"`) showing the current active tool call during multi-second agent latencies.
- Provide a prominent, single-click `Abbrechen` (Abort) action whenever `isRunning` is true so users can terminate long-running calls cleanly.
- Reserve fixed height (`min-h-[72px]`) for the shimmer skeleton container to prevent Cumulative Layout Shift (CLS = 0) when results arrive.
