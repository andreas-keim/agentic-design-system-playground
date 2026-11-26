import { useEffect, useRef, useState } from "react"
import { Play, RotateCcw, ShieldCheck } from "lucide-react"

import { ApprovalGate } from "@/components/ax/ApprovalGate"
import { ConfidenceBadge } from "@/components/ax/ConfidenceBadge"
import { DualAudienceTokenCard } from "@/components/ax/DualAudienceTokenCard"
import {
  SourceAttributionBadge,
  type AgentSource,
  type ManualSource,
} from "@/components/ax/SourceAttributionBadge"
import { ToolCallTracker, type ToolCallStep } from "@/components/ax/ToolCallTracker"
import { Button } from "@/components/ui/button"
import {
  commitChanges,
  stageChanges,
  type FieldPolicy,
  type Stage,
  type Surface,
} from "@/lib/governance/fmea-guardrails"
import { createWorkbenchStore } from "@/lib/governance/workbench-surface"
import { resolveTokenValue } from "@/lib/tokens/resolve-dtcg"
import rawTokens from "@/tokens/tokens.json"
import { PageHeader } from "./PageHeader"

const TARGET_EMAIL = "max.mustermann@lieferant.de"

const INITIAL_SURFACE: Surface = {
  id: "crm-contacts",
  version: 4,
  components: [
    {
      id: "contact-max",
      component: "ContactRecord",
      props: {
        email: "max@alt.de",
        role: "Einkauf",
      },
    },
  ],
}

const INITIAL_TOOL_STEPS: ToolCallStep[] = [
  { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "pending" },
  { id: "vat", label: "Validiere USt-ID beim Bundeszentralamt", status: "pending" },
  { id: "draft", label: "Erstelle Stammdaten-Entwurf", status: "pending" },
]

const MANUAL_PROVENANCE: ManualSource = {
  kind: "manual",
  digest: "a3f9c02e4b18d71c0092a6e81b442d1e90ab3c718f221d45b0e1f23c4d5a6b7c",
  timestamp: "2026-11-26T09:15:00Z",
}

const CONTACT_POLICY: FieldPolicy = () => ({ source: "crm-contact-policy", issues: [] })

export function AxPatternsView() {
  // Pattern 1: ApprovalGate demo state
  const [surface, setSurface] = useState<Surface>(INITIAL_SURFACE)
  const [stagedProposal, setStagedProposal] = useState<Stage | null>(null)
  const [approvalStatus, setApprovalStatus] = useState<string>("Bereit für Vorschlag")
  const [isStaging, setIsStaging] = useState(false)
  const stagingInFlightRef = useRef(false)
  const stagingRequestIdRef = useRef(0)
  const reviewTriggerRef = useRef<HTMLButtonElement>(null)

  // Pattern 2: ConfidenceBadge interactive slider state
  const [sliderScore, setSliderScore] = useState<number>(82)

  // Pattern 3: ToolCallTracker live pipeline state
  const [toolSteps, setToolSteps] = useState<ToolCallStep[]>(INITIAL_TOOL_STEPS)
  const [isPipelineRunning, setIsPipelineRunning] = useState(false)
  const pipelineTimers = useRef<number[]>([])
  const startPipelineButtonRef = useRef<HTMLButtonElement>(null)

  // Pattern 4: SourceAttributionBadge demo state
  const [agentFieldText, setAgentFieldText] = useState<string>("DE 294 817 302 (extrahiert)")
  const [agentSourceKey, setAgentSourceKey] = useState<number>(0)

  function clearPipelineTimers() {
    for (const id of pipelineTimers.current) {
      window.clearTimeout(id)
    }
    pipelineTimers.current = []
  }

  useEffect(() => {
    return () => {
      clearPipelineTimers()
      stagingRequestIdRef.current += 1
    }
  }, [])

  const currentEmail = surface.components[0]?.props.email ?? "max@alt.de"
  const isAtTargetValue = currentEmail === TARGET_EMAIL

  function restoreReviewTriggerFocus() {
    requestAnimationFrame(() => {
      reviewTriggerRef.current?.focus()
    })
  }

  async function openApprovalDemo() {
    if (stagingInFlightRef.current || stagedProposal !== null || isAtTargetValue) return
    stagingInFlightRef.current = true
    setIsStaging(true)
    const requestId = ++stagingRequestIdRef.current

    try {
      const nextStage = await stageChanges(
        surface,
        [
          {
            componentId: "contact-max",
            field: "email",
            before: currentEmail,
            after: TARGET_EMAIL,
          },
        ],
        CONTACT_POLICY,
      )
      if (requestId !== stagingRequestIdRef.current) return
      setStagedProposal(nextStage)
      setApprovalStatus("Entwurf wartet auf Freigabe")
    } catch (error) {
      if (requestId !== stagingRequestIdRef.current) return
      const message = error instanceof Error ? error.message : "Vorschlag konnte nicht erstellt werden."
      setApprovalStatus(`Staging fehlgeschlagen: ${message}`)
    } finally {
      if (requestId === stagingRequestIdRef.current) {
        stagingInFlightRef.current = false
        setIsStaging(false)
      }
    }
  }

  async function handleCommitProposal(stage: Stage, approvedDigest: string) {
    const store = createWorkbenchStore(surface, () => {})
    const updated = await commitChanges(store, stage, approvedDigest, CONTACT_POLICY)
    setSurface(updated)
    setStagedProposal(null)
    setApprovalStatus(`Übernommen (Version ${updated.version})`)
    restoreReviewTriggerFocus()
  }

  function handleRejectProposal() {
    stagingRequestIdRef.current += 1
    stagingInFlightRef.current = false
    setIsStaging(false)
    setStagedProposal(null)
    setApprovalStatus("Verworfen — alter Stand bleibt aktiv")
    restoreReviewTriggerFocus()
  }

  function startToolPipeline() {
    clearPipelineTimers()
    setIsPipelineRunning(true)
    setToolSteps([
      { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "running" },
      { id: "vat", label: "Validiere USt-ID beim Bundeszentralamt", status: "pending" },
      { id: "draft", label: "Erstelle Stammdaten-Entwurf", status: "pending" },
    ])

    const t1 = window.setTimeout(() => {
      setToolSteps([
        { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "done", durationMs: 640 },
        { id: "vat", label: "Validiere USt-ID beim Bundeszentralamt", status: "running" },
        { id: "draft", label: "Erstelle Stammdaten-Entwurf", status: "pending" },
      ])
    }, 800)

    const t2 = window.setTimeout(() => {
      setToolSteps([
        { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "done", durationMs: 640 },
        { id: "vat", label: "Validiere USt-ID beim Bundeszentralamt", status: "done", durationMs: 920 },
        { id: "draft", label: "Erstelle Stammdaten-Entwurf", status: "running" },
      ])
    }, 1800)

    const t3 = window.setTimeout(() => {
      setToolSteps([
        { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "done", durationMs: 640 },
        { id: "vat", label: "Validiere USt-ID beim Bundeszentralamt", status: "done", durationMs: 920 },
        { id: "draft", label: "Erstelle Stammdaten-Entwurf", status: "done", durationMs: 410 },
      ])
      setIsPipelineRunning(false)
    }, 2500)

    pipelineTimers.current = [t1, t2, t3]
  }

  function abortToolPipeline() {
    clearPipelineTimers()
    setIsPipelineRunning(false)
    setToolSteps((prev) =>
      prev.map((step) =>
        step.status === "running" || step.status === "pending"
          ? { ...step, status: "aborted" }
          : step,
      ),
    )
  }

  const agentProvenance: AgentSource = {
    kind: "agent",
    model: "Financial-Extractor",
    version: "2.1",
    digest: "f81c92a4b7d10e44291ac80d12a773c95b1e820f34c9d7a1b2c3d4e5f6071829",
    timestamp: "2026-11-26T14:02:00Z",
    onRollback: async () => {
      setAgentFieldText("DE 294 817 300 (Stammdaten)")
      return {
        kind: "manual",
        digest: "77d1902e4b18d71c0092a6e81b442d1e90ab3c718f221d45b0e1f23c4d5a6b7c",
        timestamp: new Date().toISOString(),
      }
    },
  }

  const primaryToken = rawTokens.color.background.primary.default
  const destructiveTextToken = rawTokens.color.text.destructive.default
  const resolvedPrimaryColor = resolveTokenValue(primaryToken.$value, rawTokens)
  const resolvedDestructiveTextColor = resolveTokenValue(destructiveTextToken.$value, rawTokens)

  return (
    <div lang="de" className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <PageHeader
        title="AX Pattern Library"
        subtitle="Fünf interaktive Human-Agent-Interaktionsmuster auf Basis von Google PAIR, Microsoft HAX und W3C DTCG Guardrails."
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        {/* Row 1: ApprovalGate + ConfidenceBadge */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          {/* Pattern 1: ApprovalGate */}
          <section className="min-w-0 flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
            <div className="grid gap-2 min-w-0">
              <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Pattern 01 · Stage & Commit
              </span>
              <h2 className="text-base font-semibold text-foreground">
                Approval-Gate mit 5s Undo-Fenster
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Agenten schreiben nie direkt in Produktivdaten. Änderungen werden gestaged, im Diff geprüft und lassen sich mit einem Klick oder Escape verwerfen.
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-border/70 bg-muted/30 p-4 grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
                <span className="font-mono text-muted-foreground break-all">
                  Kontakt: <strong className="text-foreground">{currentEmail}</strong>
                </span>
                <span role="status" aria-atomic="true" className="font-mono text-[11px] text-muted-foreground">
                  {approvalStatus}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  ref={reviewTriggerRef}
                  type="button"
                  size="sm"
                  onClick={openApprovalDemo}
                  disabled={stagedProposal !== null || isStaging || isAtTargetValue}
                  focusableWhenDisabled
                  className="gap-1.5 aria-disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Agenten-Vorschlag prüfen
                </Button>

                {surface.version > INITIAL_SURFACE.version && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSurface(INITIAL_SURFACE)
                      setApprovalStatus("Auf Ausgangsstand zurückgesetzt")
                      reviewTriggerRef.current?.focus()
                    }}
                    className="gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                )}
              </div>

              {stagedProposal && (
                <ApprovalGate
                  stage={stagedProposal}
                  impactSummary="14 E-Mails und 2 offene Vorgänge werden der neuen Kontaktadresse zugeordnet."
                  onCommit={handleCommitProposal}
                  onReject={handleRejectProposal}
                />
              )}
            </div>
          </section>

          {/* Pattern 2: ConfidenceBadge */}
          <section className="min-w-0 flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
            <div className="grid gap-2 min-w-0">
              <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Pattern 02 · Uncertainty Design
              </span>
              <h2 className="text-base font-semibold text-foreground">
                Handlungszonen statt roher Prozentwerte
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Konfidenzwerte werden in drei klare Handlungszonen übersetzt. Ein Klick auf das Badge öffnet die lokale Begründung im Popover.
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-border/70 bg-muted/30 p-4 grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <ConfidenceBadge
                  score={0.96}
                  reason="IBAN, Betrag und Lieferanten-ID stimmen exakt mit den ERP-Stammdaten überein."
                  signals={["IBAN-Prüfsumme gültig", "Rechnungsnummer im erwarteten Muster"]}
                  sourceLabel="InvoiceParser v3.2"
                />
                <ConfidenceBadge
                  score={0.74}
                  reason="IBAN stimmt mit Stammdaten überein, aber die Rechnungsnummer weicht vom gewohnten Format ab."
                  signals={["Präfix RE- fehlt", "Betrag innerhalb Toleranz"]}
                  sourceLabel="InvoiceParser v3.2"
                />
                <ConfidenceBadge
                  score={0.41}
                  reason="Zu viele Unschärfen im Scan. Der Agent schlägt keinen Wert vor."
                  signals={["OCR-Qualität unter Schwellenwert", "Kein eindeutiger Empfänger"]}
                  sourceLabel="InvoiceParser v3.2"
                />
              </div>

              <div className="grid gap-2 border-t border-border/60 pt-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label htmlFor="confidence-slider" className="text-muted-foreground">
                    Live-Schwellenwert testen ({sliderScore} %)
                  </label>
                  <ConfidenceBadge
                    score={sliderScore / 100}
                    reason={`Simulierte Bewertung bei ${sliderScore} % Modell-Konfidenz.`}
                    sourceLabel="Interactive Simulator"
                  />
                </div>
                <input
                  id="confidence-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={sliderScore}
                  onChange={(e) => setSliderScore(Number(e.target.value))}
                  className="w-full min-w-0 accent-primary cursor-pointer"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Row 2: ToolCallTracker + SourceAttributionBadge */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          {/* Pattern 3: ToolCallTracker */}
          <section className="min-w-0 flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
            <div className="grid gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Pattern 03 · Latenz & Streaming
                </span>
                <Button
                  ref={startPipelineButtonRef}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={startToolPipeline}
                  disabled={isPipelineRunning}
                  className="gap-1.5 text-xs shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Pipeline starten
                </Button>
              </div>
              <h2 className="text-base font-semibold text-foreground">
                Tool-Call-Transparenz & Graceful Abort
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Bei mehrsekündigen Tool-Aufrufen zeigt eine Live-Pille den aktiven Arbeitsschritt, während ein Skelett mit fester Höhe Layout-Shifts verhindert.
              </p>
            </div>

            <ToolCallTracker
              steps={toolSteps}
              isRunning={isPipelineRunning}
              onAbort={abortToolPipeline}
              onRunEndFocusRestore={() => startPipelineButtonRef.current?.focus()}
            />
          </section>

          {/* Pattern 4: SourceAttributionBadge */}
          <section className="min-w-0 flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
            <div className="grid gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Pattern 04 · Audit & Reversibilität
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setAgentFieldText("DE 294 817 302 (extrahiert)")
                    setAgentSourceKey((k) => k + 1)
                  }}
                  className="gap-1.5 text-xs shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Demo zurücksetzen
                </Button>
              </div>
              <h2 className="text-base font-semibold text-foreground">
                Source Attribution & 1-Klick-Rollback
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Jedes Feld trägt einen kryptografischen Herkunftsnachweis. Agenten-Werte lassen sich mit einem Klick auf den Vor-KI-Stand zurückrollen.
              </p>
            </div>

            <div className="grid gap-3 rounded-lg border border-border/70 bg-muted/30 p-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5 min-w-0">
                <div className="grid gap-0.5 min-w-0">
                  <span className="text-[11px] font-mono text-muted-foreground">Kreditor-Name</span>
                  <span className="text-sm font-medium text-foreground">Müller Maschinenbau GmbH</span>
                </div>
                <SourceAttributionBadge source={MANUAL_PROVENANCE} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5 min-w-0">
                <div className="grid gap-0.5 min-w-0">
                  <span className="text-[11px] font-mono text-muted-foreground">USt-IdNr.</span>
                  <span className="text-sm font-medium text-foreground">{agentFieldText}</span>
                </div>
                <SourceAttributionBadge key={agentSourceKey} source={agentProvenance} />
              </div>
            </div>
          </section>
        </div>

        {/* Row 3: DualAudienceTokenCard */}
        <section className="min-w-0 grid gap-4 rounded-xl border border-border bg-card p-6">
          <div className="grid gap-1 min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Pattern 05 · Dual-Audience Design Tokens
            </span>
            <h2 className="text-base font-semibold text-foreground">
              W3C DTCG Tokens mit Maschinen-Guardrails
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-3xl">
              Dieselbe Token-Quelle liefert Kontext für Menschen (<code className="font-mono text-xs">$description</code>) und verbindliche Verwendungsregeln für Coding-Agenten (<code className="font-mono text-xs">$extensions.agentic</code>).
            </p>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <DualAudienceTokenCard
              tokenName="color.background.primary.default"
              tokenType="color"
              rawValue={primaryToken.$value}
              resolvedValue={resolvedPrimaryColor}
              description={primaryToken.$description}
              descriptionLang="en"
              useFor={primaryToken.$extensions.agentic.useFor}
              avoidFor={primaryToken.$extensions.agentic.avoidFor}
              ruleId={primaryToken.$extensions.agentic.ruleId}
              maxAgency={primaryToken.$extensions.agentic.maxAgency}
              rawToken={primaryToken}
            />

            <DualAudienceTokenCard
              tokenName="color.text.destructive.default"
              tokenType="color"
              rawValue={destructiveTextToken.$value}
              resolvedValue={resolvedDestructiveTextColor}
              description={destructiveTextToken.$description}
              descriptionLang="en"
              useFor={destructiveTextToken.$extensions.agentic.useFor}
              avoidFor={destructiveTextToken.$extensions.agentic.avoidFor}
              rawToken={destructiveTextToken}
            />
          </div>
        </section>
      </div>
    </div>
  )
}
