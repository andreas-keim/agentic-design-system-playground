import { Popover } from "@base-ui/react/popover"
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react"
import { useState } from "react"
import { Button } from "../ui/button"

export type ConfidenceZone = "high" | "medium" | "low"

export interface ConfidenceBadgeProps {
  /** Normalized confidence score between 0 and 1 (or 0..100 if > 1). */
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

function resolveConfidenceZone(score: number): {
  zone: ConfidenceZone
  percent: number
} {
  const normalized = score > 1 ? Math.min(100, Math.max(0, score)) / 100 : Math.min(1, Math.max(0, score))
  const percent = Math.round(normalized * 100)
  if (normalized > 0.9) return { zone: "high", percent }
  if (normalized >= 0.6) return { zone: "medium", percent }
  return { zone: "low", percent }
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
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15",
    dotClass: "text-emerald-600 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  medium: {
    defaultLabel: "Prüfung empfohlen",
    actionHint: "Mittlere Konfidenz (60–90 %): Einzelne Felder weichen ab und sollten geprüft werden.",
    badgeClass: "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15",
    dotClass: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  low: {
    defaultLabel: "Manuell erfassen",
    actionHint: "Niedrige Konfidenz (< 60 %): Zu viele Unschärfen. Der Agent schlägt keinen Wert vor.",
    badgeClass: "border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/15",
    dotClass: "text-red-600 dark:text-red-400",
    Icon: XCircle,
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
  const { zone, percent } = resolveConfidenceZone(score)
  const config = ZONE_CONFIG[zone]
  const Icon = config.Icon
  const displayLabel = label ?? config.defaultLabel

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <Button
            size="sm"
            variant="outline"
            lang="de"
            className={`gap-1.5 rounded-full font-[var(--font-weight-medium)] ${config.badgeClass}`}
            aria-label={`${displayLabel} (${percent} % Konfidenz) – Begründung anzeigen`}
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
            className="grid max-h-[var(--available-height)] w-80 max-w-prose gap-[var(--space-component-sm)] overflow-auto rounded-[var(--radii-md)] border border-border bg-popover p-[var(--space-component-md)] text-sm text-popover-foreground shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <Popover.Title className="font-[var(--font-weight-bold)] text-foreground">
                Handlungszone: {displayLabel}
              </Popover.Title>
              <span className="font-mono text-xs text-muted-foreground">{percent} %</span>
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
