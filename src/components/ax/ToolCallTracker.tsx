import { Check, Loader2, OctagonX, X } from "lucide-react"
import { Button } from "../ui/button"

export type ToolCallStepStatus = "pending" | "running" | "done" | "aborted" | "error"

export interface ToolCallStep {
  id: string
  label: string
  status: ToolCallStepStatus
  detail?: string
  durationMs?: number
}

export interface ToolCallTrackerProps {
  /** Ordered list of tool call steps performed by the agent. */
  steps: ToolCallStep[]
  /** Whether the agent pipeline is currently executing. */
  isRunning: boolean
  /** Callback to gracefully abort the active tool call. */
  onAbort?: () => void
  /** Optional title for the skeleton preview area. */
  skeletonLabel?: string
}

export function ToolCallTracker({
  steps,
  isRunning,
  onAbort,
  skeletonLabel = "Ergebnisvorschau wird vorbereitet",
}: ToolCallTrackerProps) {
  const activeStep =
    steps.find((s) => s.status === "running") ??
    steps.find((s) => s.status === "aborted") ??
    steps.find((s) => s.status === "error") ??
    steps[steps.length - 1]

  const isAborted = !isRunning && steps.some((s) => s.status === "aborted")
  const hasError = !isRunning && steps.some((s) => s.status === "error")
  const isCompleted = !isRunning && !isAborted && !hasError && steps.length > 0 && steps.every((s) => s.status === "done")

  return (
    <section
      lang="de"
      aria-label="Tool-Call-Fortschritt"
      className="grid gap-[var(--space-component-md)] rounded-[var(--radii-md)] border border-border bg-card p-[var(--space-component-md)] text-card-foreground"
    >
      {/* Live Status Pill + Graceful Abort */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-component-sm)]">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-[var(--font-weight-medium)] text-foreground"
        >
          {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" aria-hidden="true" />}
          {isCompleted && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />}
          {isAborted && <OctagonX className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />}
          {hasError && <X className="h-3.5 w-3.5 text-destructive shrink-0" aria-hidden="true" />}
          <span>
            {isRunning && activeStep
              ? activeStep.label
              : isCompleted
                ? "Alle Tool-Aufrufe abgeschlossen"
                : isAborted
                  ? "Vorgang vom Nutzer abgebrochen"
                  : hasError
                    ? "Tool-Aufruf fehlgeschlagen"
                    : "Bereit für Ausführung"}
          </span>
        </div>

        {isRunning && onAbort && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onAbort}
            className="gap-1.5 text-xs"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Abbrechen
          </Button>
        )}
      </div>

      {/* Step Timeline */}
      <ol className="grid gap-2 text-xs">
        {steps.map((step) => {
          const isStepRunning = step.status === "running"
          const isStepDone = step.status === "done"
          const isStepAborted = step.status === "aborted"
          const isStepError = step.status === "error"

          return (
            <li
              key={step.id}
              className={`flex items-center justify-between gap-3 rounded-[var(--radii-md)] border px-3 py-2 transition-colors ${
                isStepRunning
                  ? "border-primary/40 bg-primary/5 text-foreground"
                  : isStepAborted
                    ? "border-amber-500/30 bg-amber-500/5 text-muted-foreground"
                    : isStepError
                      ? "border-destructive/30 bg-destructive/5 text-destructive"
                      : "border-border/60 bg-background/50 text-muted-foreground"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isStepRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" aria-hidden="true" />}
                {isStepDone && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />}
                {isStepAborted && <OctagonX className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />}
                {isStepError && <X className="h-3.5 w-3.5 text-destructive shrink-0" aria-hidden="true" />}
                {step.status === "pending" && (
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 shrink-0 mx-0.5" aria-hidden="true" />
                )}
                <span className={`truncate ${isStepRunning || isStepDone ? "font-[var(--font-weight-medium)] text-foreground" : ""}`}>
                  {step.label}
                </span>
              </div>

              {step.durationMs !== undefined && (
                <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                  {step.durationMs} ms
                </span>
              )}
            </li>
          )
        })}
      </ol>

      {/* Zero-CLS Shimmer Skeleton during active latency */}
      <div
        aria-hidden={!isRunning}
        className="rounded-[var(--radii-md)] border border-border/60 bg-muted/25 p-3 min-h-[72px] flex flex-col justify-center gap-2"
      >
        {isRunning ? (
          <div className="grid gap-2" aria-label={skeletonLabel}>
            <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {isCompleted
              ? "Ergebnisdaten vollständig geladen (0 Layout-Shifts)."
              : isAborted
                ? "Ausführung sauber gestoppt. Keine Teiländerungen geschrieben."
                : hasError
                  ? "Ausführung unterbrochen. Bitte Eingaben prüfen."
                  : "Starte einen Lauf, um Live-Tool-Calls und Latenz-Skelett zu sehen."}
          </p>
        )}
      </div>
    </section>
  )
}
