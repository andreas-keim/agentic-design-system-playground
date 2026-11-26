import { Check, Loader2, OctagonX, X } from "lucide-react"
import { useCallback, useLayoutEffect, useRef, useState } from "react"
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
  /** Optional callback to restore focus to the external start trigger when a run ends. */
  onRunEndFocusRestore?: () => void
  /** Optional title for the skeleton preview area. */
  skeletonLabel?: string
}

const STEP_STATUS_TEXT: Record<ToolCallStepStatus, string> = {
  pending: "Wartend",
  running: "Läuft",
  done: "Abgeschlossen",
  aborted: "Abgebrochen",
  error: "Fehlgeschlagen",
}

export function ToolCallTracker({
  steps,
  isRunning,
  onAbort,
  onRunEndFocusRestore,
  skeletonLabel = "Ergebnisvorschau wird vorbereitet",
}: ToolCallTrackerProps) {
  const [abortRequested, setAbortRequested] = useState(false)
  const abortLockRef = useRef(false)
  const abortButtonRef = useRef<HTMLButtonElement>(null)
  const abortHadFocus = useRef(false)
  const trackAbortButton = useCallback((node: HTMLButtonElement | null) => {
    if (!node) {
      // React detaches the ref before removing the focused button from the DOM.
      abortHadFocus.current = abortButtonRef.current === document.activeElement
    }
    abortButtonRef.current = node
  }, [])
  const prevRunningRef = useRef(isRunning)

  useLayoutEffect(() => {
    const wasRunning = prevRunningRef.current
    prevRunningRef.current = isRunning

    if (!wasRunning && isRunning) {
      abortLockRef.current = false
      setAbortRequested(false)
      abortButtonRef.current?.focus()
    } else if (wasRunning && !isRunning) {
      abortLockRef.current = false
      setAbortRequested(false)
      if (abortHadFocus.current) {
        abortHadFocus.current = false
        onRunEndFocusRestore?.()
      }
    }
  }, [isRunning, onRunEndFocusRestore])

  const runningStep = steps.find((s) => s.status === "running")
  const isAborted = !isRunning && steps.some((s) => s.status === "aborted")
  const hasError = !isRunning && steps.some((s) => s.status === "error")
  const isCompleted =
    !isRunning && !isAborted && !hasError && steps.length > 0 && steps.every((s) => s.status === "done")

  const statusText = isRunning
    ? abortRequested
      ? "Abbruch angefordert …"
      : runningStep
        ? runningStep.label
        : "Ausführung wird vorbereitet"
    : isCompleted
      ? "Alle Tool-Aufrufe abgeschlossen"
      : isAborted
        ? "Vorgang vom Nutzer abgebrochen"
        : hasError
          ? "Tool-Aufruf fehlgeschlagen"
          : "Bereit für Ausführung"

  function handleAbortClick() {
    if (!onAbort || abortLockRef.current) return
    abortLockRef.current = true
    setAbortRequested(true)
    onAbort()
  }

  return (
    <section
      lang="de"
      aria-label="Tool-Call-Fortschritt"
      className="min-w-0 grid gap-[var(--space-component-md)] rounded-[var(--radii-md)] border border-border bg-card p-[var(--space-component-md)] text-card-foreground"
    >
      {/* Live Status Pill + Graceful Abort */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-component-sm)] min-w-0">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-[var(--font-weight-medium)] text-foreground max-w-full"
        >
          {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" aria-hidden="true" />}
          {isCompleted && (
            <Check
              className="h-3.5 w-3.5 text-[var(--color-feedback-success)] shrink-0"
              aria-hidden="true"
            />
          )}
          {isAborted && (
            <OctagonX
              className="h-3.5 w-3.5 text-[var(--color-feedback-warning)] shrink-0"
              aria-hidden="true"
            />
          )}
          {hasError && (
            <X className="h-3.5 w-3.5 text-[var(--color-feedback-error)] shrink-0" aria-hidden="true" />
          )}
          <span className="break-words min-w-0">{statusText}</span>
        </div>

        {isRunning && onAbort && (
          <Button
            ref={trackAbortButton}
            type="button"
            size="sm"
            variant="outline"
            disabled={abortRequested}
            focusableWhenDisabled
            onClick={handleAbortClick}
            className="gap-1.5 text-xs shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {abortRequested ? "Abbruch angefordert" : "Abbrechen"}
          </Button>
        )}
      </div>

      {/* Step Timeline */}
      <ol className="grid gap-2 text-xs min-w-0">
        {steps.map((step) => {
          const isStepRunning = step.status === "running"
          const isStepDone = step.status === "done"
          const isStepAborted = step.status === "aborted"
          const isStepError = step.status === "error"

          return (
            <li
              key={step.id}
              className={`flex items-center justify-between gap-3 rounded-[var(--radii-md)] border px-3 py-2 transition-colors min-w-0 ${
                isStepRunning
                  ? "border-primary/40 bg-primary/5 text-foreground"
                  : isStepAborted
                    ? "border-[var(--color-feedback-warning)]/35 bg-[var(--color-feedback-warning)]/5 text-muted-foreground"
                    : isStepError
                      ? "border-[var(--color-feedback-error)]/35 bg-[var(--color-feedback-error)]/5 text-[var(--color-feedback-error)]"
                      : "border-border/60 bg-background/50 text-muted-foreground"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isStepRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" aria-hidden="true" />}
                {isStepDone && (
                  <Check
                    className="h-3.5 w-3.5 text-[var(--color-feedback-success)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                {isStepAborted && (
                  <OctagonX
                    className="h-3.5 w-3.5 text-[var(--color-feedback-warning)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                {isStepError && (
                  <X className="h-3.5 w-3.5 text-[var(--color-feedback-error)] shrink-0" aria-hidden="true" />
                )}
                {step.status === "pending" && (
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 shrink-0 mx-0.5" aria-hidden="true" />
                )}
                <span className={`break-words min-w-0 ${isStepRunning || isStepDone ? "font-[var(--font-weight-medium)] text-foreground" : ""}`}>
                  {step.label}
                </span>
                <span className="sr-only">({STEP_STATUS_TEXT[step.status]})</span>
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
      <div className="rounded-[var(--radii-md)] border border-border/60 bg-muted/25 p-3 min-h-[72px] flex flex-col justify-center gap-2">
        {isRunning ? (
          <div role="img" className="grid gap-2" aria-label={skeletonLabel}>
            <div aria-hidden="true" className="h-3 w-2/3 rounded bg-muted animate-pulse" />
            <div aria-hidden="true" className="h-3 w-1/2 rounded bg-muted animate-pulse" />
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
