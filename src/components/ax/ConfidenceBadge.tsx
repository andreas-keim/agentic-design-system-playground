import { Popover } from "@base-ui/react/popover"
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react"
import { useState } from "react"
import { Button } from "../ui/button"

export type ConfidenceZone = "high" | "medium" | "low" | "unknown"

export interface ConfidenceBadgeProps {
  /** Normalized confidence score in the range 0..1. Non-finite values render as "unknown". */
  score: number
  /** Local feature attribution explaining why this confidence zone applies. */
  reason: string
  /** Optional list of contributing signals or field checks. */
  signals?: string[]
  /** Optional model or evaluator identifier. */
  sourceLabel?: string
  /** Optional custom label override for the badge trigger. */
  label?: string
}

function formatPercent(normalized: number, zone: ConfidenceZone): string {
  const raw = normalized * 100
  const rounded = Math.round(raw)
  const crossesLowBoundary =
    (zone === "low" && rounded >= 60) || (zone === "medium" && rounded < 60)
  const crossesHighBoundary =
    (zone === "medium" && rounded > 90) || (zone === "high" && rounded <= 90)

  if (crossesLowBoundary || crossesHighBoundary) {
    const tenth = raw.toFixed(1)
    if (zone === "low" && tenth === "60.0") return "< 60 %"
    if (zone === "high" && tenth === "90.0") return "> 90 %"
    return `${tenth.replace(".", ",")} %`
  }
  return `${rounded} %`
}

function resolveConfidenceZone(score: number): {
  zone: ConfidenceZone
  percentDisplay: string
} {
  if (!Number.isFinite(score)) {
    return { zone: "unknown", percentDisplay: "Unbekannt" }
  }
  const normalized = Math.min(1, Math.max(0, score))
  const zone: ConfidenceZone =
    normalized > 0.9 ? "high" : normalized >= 0.6 ? "medium" : "low"
  return {
    zone,
    percentDisplay: formatPercent(normalized, zone),
  }
}

const ZONE_CONFIG: Record<
  ConfidenceZone,
  {
    defaultLabel: string
    actionHint: string
    badgeClass: string
    dotClass: string
    Icon: typeof CheckCircle2
  }
> = {
  high: {
    defaultLabel: "Geprüft",
    actionHint: "Hohe Konfidenz (> 90 %): Datensatz ist verifiziert, Übernahme mit einem Klick.",
    badgeClass:
      "border-[var(--color-feedback-success)]/35 bg-[var(--color-feedback-success)]/10 text-[var(--color-feedback-success)] hover:bg-[var(--color-feedback-success)]/15",
    dotClass: "text-[var(--color-feedback-success)]",
    Icon: CheckCircle2,
  },
  medium: {
    defaultLabel: "Prüfung empfohlen",
    actionHint: "Mittlere Konfidenz (60–90 %): Einzelne Felder weichen ab und sollten geprüft werden.",
    badgeClass:
      "border-[var(--color-feedback-warning)]/40 bg-[var(--color-feedback-warning)]/10 text-[var(--color-feedback-warning)] hover:bg-[var(--color-feedback-warning)]/15",
    dotClass: "text-[var(--color-feedback-warning)]",
    Icon: AlertTriangle,
  },
  low: {
    defaultLabel: "Manuell erfassen",
    actionHint: "Niedrige Konfidenz (< 60 %): Zu viele Unschärfen. Der Agent schlägt keinen Wert vor.",
    badgeClass:
      "border-[var(--color-feedback-error)]/35 bg-[var(--color-feedback-error)]/10 text-[var(--color-feedback-error)] hover:bg-[var(--color-feedback-error)]/15",
    dotClass: "text-[var(--color-feedback-error)]",
    Icon: XCircle,
  },
  unknown: {
    defaultLabel: "Unbekannt",
    actionHint: "Konfidenzwert nicht verfügbar oder ungültig. Bitte manuell prüfen.",
    badgeClass: "border-border bg-muted/60 text-foreground hover:bg-muted",
    dotClass: "text-muted-foreground",
    Icon: HelpCircle,
  },
}

export function ConfidenceBadge({
  score,
  reason,
  signals = [],
  sourceLabel,
  label,
}: ConfidenceBadgeProps) {
  const [open, setOpen] = useState(false)
  const { zone, percentDisplay } = resolveConfidenceZone(score)
  const config = ZONE_CONFIG[zone]
  const Icon = config.Icon
  const displayLabel = label ?? config.defaultLabel
  const ariaConfidence = zone === "unknown" ? "Konfidenz unbekannt" : `${percentDisplay} Konfidenz`

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <Button
            size="sm"
            variant="outline"
            lang="de"
            className={`gap-1.5 rounded-full font-[var(--font-weight-medium)] ${config.badgeClass}`}
            aria-label={`${displayLabel} (${ariaConfidence}) – Begründung anzeigen`}
          />
        }
      >
        <Icon className={`h-3.5 w-3.5 shrink-0 ${config.dotClass}`} aria-hidden="true" />
        <span>{displayLabel}</span>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} className="z-50 max-w-[var(--available-width)]">
          <Popover.Popup
            lang="de"
            className="grid max-h-[var(--available-height)] w-80 max-w-[var(--available-width)] gap-[var(--space-component-sm)] overflow-auto rounded-[var(--radii-md)] border border-border bg-popover p-[var(--space-component-md)] text-sm text-popover-foreground shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <Popover.Title className="font-[var(--font-weight-bold)] text-foreground">
                Handlungszone: {displayLabel}
              </Popover.Title>
              <span className="font-mono text-xs text-muted-foreground">{percentDisplay}</span>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">{config.actionHint}</p>

            <div className="rounded-[var(--radii-md)] border border-border/70 bg-muted/40 p-2.5 text-xs leading-relaxed text-foreground">
              {reason}
            </div>

            {signals.length > 0 && (
              <ul className="grid gap-1 text-xs text-muted-foreground list-disc pl-4">
                {signals.map((signal) => (
                  <li key={signal}>{signal}</li>
                ))}
              </ul>
            )}

            {sourceLabel && (
              <p className="text-[11px] font-mono text-muted-foreground">
                Evaluator: {sourceLabel}
              </p>
            )}

            <div className="flex justify-end pt-1">
              <Popover.Close render={<Button size="sm" variant="ghost" />}>
                Schließen
              </Popover.Close>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
