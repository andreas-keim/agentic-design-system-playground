import { Check, Code2, ShieldAlert, ShieldCheck } from "lucide-react"
import { useState } from "react"
import { Button } from "../ui/button"

export interface DualAudienceTokenCardProps {
  /** Canonical W3C DTCG token path, e.g. "color.background.primary.default". */
  tokenName: string
  /** W3C DTCG $type value. */
  tokenType: "color" | "dimension" | "number" | "fontFamily" | string
  /** Raw $value (may be an alias reference like "{colors.violet.700}"). */
  rawValue: string | number
  /** Resolved primitive value (e.g. "#6d28d9" or "12px"). */
  resolvedValue: string | number
  /** Human-readable $description. */
  description: string
  /** BCP-47 language tag for the human description (defaults to "en" for English token descriptions). */
  descriptionLang?: "de" | "en"
  /** Allowed agentic usage rules from $extensions.agentic.useFor. */
  useFor: string | string[]
  /** Forbidden agentic usage rules from $extensions.agentic.avoidFor. */
  avoidFor: string | string[]
  /** Optional governance rule identifier. */
  ruleId?: string
  /** Optional maximum autonomy level allowed for this token. */
  maxAgency?: number
  /** Optional verbatim DTCG token object to preserve all original governance fields on export. */
  rawToken?: Record<string, unknown>
}

function normalizeRules(rules: string | string[]): string[] {
  return Array.isArray(rules) ? rules : [rules]
}

function nestTokenByPath(path: string, leaf: unknown): Record<string, unknown> {
  const segments = path.split(".").filter(Boolean)
  let current: unknown = leaf
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    current = { [segments[i]]: current }
  }
  return current as Record<string, unknown>
}

export function DualAudienceTokenCard({
  tokenName,
  tokenType,
  rawValue,
  resolvedValue,
  description,
  descriptionLang = "en",
  useFor,
  avoidFor,
  ruleId,
  maxAgency,
  rawToken,
}: DualAudienceTokenCardProps) {
  const [showJson, setShowJson] = useState(false)
  const useForList = normalizeRules(useFor)
  const avoidForList = normalizeRules(avoidFor)
  const isColor = tokenType === "color" && typeof resolvedValue === "string"

  const leafPayload = rawToken ?? {
    $value: rawValue,
    $type: tokenType,
    $description: description,
    $extensions: {
      agentic: {
        ...(ruleId ? { ruleId } : {}),
        ...(maxAgency !== undefined ? { maxAgency } : {}),
        useFor,
        avoidFor,
      },
    },
  }

  const dtcgSnippet = JSON.stringify(nestTokenByPath(tokenName, leafPayload), null, 2)

  return (
    <article
      lang="de"
      aria-label={`Dual-Audience Token ${tokenName}`}
      className="min-w-0 grid gap-[var(--space-component-md)] rounded-[var(--radii-md)] border border-border bg-card p-[var(--space-component-md)] text-card-foreground"
    >
      {/* Header: Token Swatch / Preview + Canonical Name + JSON Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          {isColor ? (
            <span
              className="h-9 w-9 shrink-0 rounded-[var(--radii-md)] border border-border shadow-xs"
              style={{ backgroundColor: String(resolvedValue) }}
              aria-hidden="true"
            />
          ) : (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radii-md)] border border-border bg-muted/50 font-mono text-xs text-foreground"
              aria-hidden="true"
            >
              {String(resolvedValue)}
            </span>
          )}

          <div className="min-w-0">
            <h3 className="font-mono text-xs sm:text-sm font-[var(--font-weight-bold)] text-foreground truncate">
              {tokenName}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-mono text-muted-foreground">
              <span>{String(rawValue)}</span>
              {String(rawValue) !== String(resolvedValue) && (
                <>
                  <span aria-hidden="true">→</span>
                  <span className="text-foreground">{String(resolvedValue)}</span>
                </>
              )}
              {maxAgency !== undefined && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-foreground">
                  maxAgency: {maxAgency}
                </span>
              )}
            </div>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={showJson}
          onClick={() => setShowJson((prev) => !prev)}
          className="gap-1.5 text-xs shrink-0"
        >
          {showJson ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Code2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {showJson ? "Ansicht" : "W3C JSON"}
        </Button>
      </div>

      {/* Audience 1: Human UX Context ($description) */}
      <div className="grid gap-1 min-w-0">
        <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
          Menschliche Ebene ($description)
        </span>
        <p lang={descriptionLang} className="text-xs sm:text-sm text-foreground leading-relaxed">
          {description}
        </p>
      </div>

      {/* Audience 2: Machine / Agent Guardrails ($extensions.agentic) */}
      {showJson ? (
        <pre tabIndex={0} lang="en" aria-label={`DTCG JSON: ${tokenName}`} role="region" className="focus-visible:outline-2 focus-visible:outline-foreground w-full max-w-full overflow-x-auto rounded-[var(--radii-md)] border border-border bg-muted/50 p-3 font-mono text-[11px] leading-relaxed text-foreground">
          <code>{dtcgSnippet}</code>
        </pre>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 min-w-0">
          <div className="min-w-0 rounded-[var(--radii-md)] border border-[var(--color-feedback-success)]/30 bg-[var(--color-feedback-success)]/5 p-3">
            <div className="flex items-center gap-1.5 text-xs font-[var(--font-weight-bold)] text-[var(--color-feedback-success)] mb-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>useFor (Erlaubt)</span>
            </div>
            <ul lang={descriptionLang} className="grid gap-1 text-xs text-foreground list-disc pl-4 break-words">
              {useForList.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="min-w-0 rounded-[var(--radii-md)] border border-[var(--color-feedback-error)]/30 bg-[var(--color-feedback-error)]/5 p-3">
            <div className="flex items-center gap-1.5 text-xs font-[var(--font-weight-bold)] text-[var(--color-feedback-error)] mb-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>avoidFor (Verboten)</span>
            </div>
            <ul lang={descriptionLang} className="grid gap-1 text-xs text-foreground list-disc pl-4 break-words">
              {avoidForList.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </article>
  )
}
