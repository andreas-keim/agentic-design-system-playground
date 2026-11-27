import { createElement as h } from "react"
import { flushSync } from "react-dom"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { ApprovalGate, type ApprovalGateProps } from "../src/components/ax/ApprovalGate"
import { AxPatternsView } from "../src/showcase/AxPatternsView"
import tokens from "../src/tokens/tokens.json"
import ApprovalScenario from "../src/showcase/ApprovalScenario"
import { GuardrailInspector } from "../src/components/governance/GuardrailInspector"
import { SourceAttributionBadge, type AgentSource, type ManualSource } from "../src/components/ax/SourceAttributionBadge"
import { ConfidenceBadge } from "../src/components/ax/ConfidenceBadge"
import { ToolCallTracker, type ToolCallStep } from "../src/components/ax/ToolCallTracker"
import { DualAudienceTokenCard } from "../src/components/ax/DualAudienceTokenCard"
import { commitChanges, stageChanges, stageRollback, type Surface } from "../src/lib/governance/fmea-guardrails"
import { createWorkbenchStore, initialButtonSurface } from "../src/lib/governance/workbench-surface"
import "../src/index.css"

const base: Surface = { id: "contacts", version: 4, components: [
  { id: "contact-7", component: "Contact", props: { name: "Ada" } },
] }
const edit = { componentId: "contact-7", field: "name", before: "Ada", after: "Ada Kim" }
const policy = () => ({ source: "contact-policy", issues: [] })
const stage = await stageChanges(base, [edit], policy)
const manual: ManualSource = {
  kind: "manual", digest: "ab".repeat(32), timestamp: "2026-11-18T08:17:00Z",
}
const timestamp = "2026-11-20T09:45:00Z"
let host: HTMLDivElement
let opener: HTMLButtonElement
let root: Root
beforeEach(() => {
  opener = document.createElement("button")
  opener.textContent = "Review"
  host = document.createElement("div")
  document.body.append(opener, host)
  opener.focus()
  root = createRoot(host)
})
afterEach(() => {
  root.unmount()
  host.remove()
  opener.remove()
  vi.useRealTimers()
})

const button = (name: string | RegExp) => page.getByRole("button", { name })
const dialog = () => page.getByRole("dialog")
function renderGate(overrides: Partial<ApprovalGateProps> = {}) {
  const props = {
    stage, impactSummary: "Der Name im Kontaktverzeichnis ändert sich.",
    onCommit: vi.fn(), onReject: vi.fn(), ...overrides,
  }
  flushSync(() => root.render(h(ApprovalGate, props)))
  return props
}

function clock() {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] })
}
function advance(ms: number) {
  flushSync(() => { vi.advanceTimersByTime(ms) })
}

describe("ApprovalGate", () => {
  it("names and describes the modal, shows the scoped diff, traps Tab and restores focus on Escape", async () => {
    const { onReject, onCommit } = renderGate()
    await expect.element(dialog()).toHaveAccessibleName("Änderungen prüfen")
    await expect.element(dialog()).toHaveAccessibleDescription(/Kontaktverzeichnis.*contacts \(Version 4\).*1 Datensatz/)
    await expect.element(dialog()).toHaveAttribute("aria-modal", "true")
    expect(dialog().element().querySelector("del")?.textContent).toBe("Ada")
    expect(dialog().element().querySelector("ins")?.textContent).toBe("Ada Kim")
    await expect.element(page.getByRole("status")).toHaveAttribute("aria-live", "polite")
    const reject = button(/Ablehnen/)
    await expect.element(reject).toHaveFocus()
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}")
    await expect.element(page.getByText("Technische Details zum Vorschlag")).toHaveFocus()
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}")
    await expect.element(button("Änderungen freigeben")).toHaveFocus()
    await userEvent.keyboard("{Tab}")
    await expect.element(page.getByText("Technische Details zum Vorschlag")).toHaveFocus()
    await userEvent.keyboard("{Tab}")
    await expect.element(reject).toHaveFocus()
    await userEvent.keyboard("{Escape}")
    await expect.element(dialog()).not.toBeInTheDocument()
    await expect.poll(() => document.activeElement).toBe(opener)
    expect(onReject).toHaveBeenCalledOnce()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("rejects with one click", async () => {
    const { onReject, onCommit } = renderGate()
    await button(/Ablehnen/).click()
    expect(onReject).toHaveBeenCalledOnce()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("dispatches the reviewed digest exactly once, at five seconds", async () => {
    const { onCommit } = renderGate()
    clock()
    await button("Änderungen freigeben").click()
    await expect.element(page.getByRole("status")).toHaveTextContent("Übernahme in 5 Sekunden.")
    advance(4000)
    await expect.element(page.getByRole("status")).toHaveTextContent("Übernahme in 1 Sekunde.")
    advance(999)
    expect(onCommit).not.toHaveBeenCalled()
    advance(1)
    advance(5000)
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(stage, stage.digest)
  })

  it.each(["Escape", "button"])("cancels the pending write via %s at the last millisecond", async method => {
    const { onReject, onCommit } = renderGate()
    clock()
    await button("Änderungen freigeben").click()
    advance(4999)
    const undo = button(/Freigabe zurücknehmen/)
    await expect.element(undo).toHaveFocus()
    if (method === "Escape") await userEvent.keyboard("{Escape}")
    else await undo.click()
    advance(5001)
    expect(onReject).toHaveBeenCalledOnce()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("approves in place, supports Escape, and commits once after the deadline", async () => {
    const label = "Use draft as the primary action"
    const { onCommit, onReject } = renderGate({ inlineActionLabel: label })
    clock()
    await button(label).click()
    await expect.element(dialog()).not.toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    advance(5000)
    expect(onReject).toHaveBeenCalledOnce()
    expect(onCommit).not.toHaveBeenCalled()
    flushSync(() => root.render(null))
    renderGate({ inlineActionLabel: label, onCommit })
    await button(label).click()
    advance(4999)
    expect(onCommit).not.toHaveBeenCalled()
    advance(1)
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(stage, stage.digest)
  })

  it("commits immediately when the undo window is disabled", async () => {
    const { onCommit } = renderGate({ allowUndo: false })
    await button("Änderungen freigeben").click()
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(stage, stage.digest)
  })

  it("invalidates approval when the proposal changes and on unmount", async () => {
    const replacement = await stageChanges(base, [{ ...edit, after: "Ada Lee" }], policy)
    const { onCommit } = renderGate()
    clock()
    await button("Änderungen freigeben").click()
    advance(2000)
    renderGate({ stage: replacement, onCommit })
    advance(5000)
    await expect.element(button("Änderungen freigeben")).toBeVisible()
    await button("Änderungen freigeben").click()
    flushSync(() => root.render(null))
    advance(5000)
    expect(onCommit).not.toHaveBeenCalled()
  })
})

it.each(["approve", "discard"])("keeps the original review details accessible after %s", async action => {
  clock()
  vi.setSystemTime(new Date("2026-11-20T10:00:00Z"))
  flushSync(() => root.render(h(ApprovalScenario, { active: true })))
  const technical = page.getByText("Technische Details zum Vorschlag", { exact: true })
  const policy = page.getByText("Welche Regel greift hier?", { exact: true })
  await technical.click()
  const details = technical.element().closest("details")!
  const digest = details.querySelector("code")?.textContent
  expect(digest).toMatch(/^[a-f0-9]{64}$/)
  if (action === "discard") {
    await button("Vorschlag verwerfen").click()
    await expect.element(button("Vorschlag erneut ansehen")).toBeVisible()
  } else {
    await button(/als Hauptaktion übernehmen/).click()
    advance(5000)
    await expect.element(button("Vom Agenten vorgeschlagen")).toBeVisible()
  }
  await expect.element(technical).toBeVisible()
  expect(details.open).toBe(true)
  expect(details.querySelector("code")?.textContent).toBe(digest)
  await policy.click()
  expect(policy.element().closest("details")?.querySelector("figcaption")?.textContent)
    .toContain("von publish zu save-draft")
})

it("stages the Workbench proposal and commits the reviewed change through the store", async () => {
  clock()
  vi.setSystemTime(new Date("2026-11-20T10:00:00Z"))
  const initial = initialButtonSurface()
  const store = createWorkbenchStore(initial, surface => root.render(h(GuardrailInspector, { surface, store })))
  flushSync(() => root.render(h(GuardrailInspector, { surface: initial, store })))
  await page.getByRole("combobox").selectOptions("valid")
  await button("Stage changes").click()
  await expect.element(dialog()).toHaveAccessibleDescription(/2 Datensätze/)
  await userEvent.keyboard("{Escape}")
  await expect.element(button("Stage changes")).toHaveFocus()
  await button("Stage changes").click()
  await expect.element(dialog()).toBeVisible()
  await button("Änderungen freigeben").click()
  advance(4999)
  expect(await store.read(initial.id)).toEqual(initial)
  advance(1)
  await expect.element(button("Review rollback")).toBeVisible()
  const updated = await store.read(initial.id)
  expect(updated.version).toBe(initial.version + 1)
  expect(updated.components.find(item => item.id === "save-draft")?.props.variant).toBe("primary")
})

describe("SourceAttributionBadge", () => {
  function show(source: ManualSource | AgentSource) {
    flushSync(() => root.render(h(SourceAttributionBadge, { source })))
  }
  function agent(onRollback: AgentSource["onRollback"]): AgentSource {
    return { kind: "agent", model: "Extractor", version: "2.1", digest: stage.digest, timestamp, onRollback }
  }

  it("exposes manual provenance and supports keyboard disclosure and dismissal", async () => {
    show(manual)
    const trigger = button("Manuell")
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false")
    ;(trigger.element() as HTMLButtonElement).focus()
    await userEvent.keyboard("{Enter}")
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true")
    expect(trigger.element().getAttribute("aria-controls")).toBe(dialog().element().id)
    await expect.element(dialog()).toHaveAccessibleName("Herkunft des Feldwerts")
    expect(dialog().element().querySelector("time")?.dateTime).toBe(manual.timestamp)
    expect(dialog().element().querySelector("code")?.textContent).toBe(manual.digest)
    await expect.element(button(/Vor-KI/)).not.toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await expect.element(trigger).toHaveFocus()
    await expect.element(dialog()).not.toBeInTheDocument()
  })

  it("restores the stored field and its manual provenance with one click", async () => {
    const store = createWorkbenchStore(base, () => {})
    const current = await commitChanges(store, stage, stage.digest, policy)
    const rollback = vi.fn(async (digest: string) => {
      expect(digest).toBe(stage.digest)
      const inverse = await stageRollback(current, stage, policy)
      await commitChanges(store, inverse, inverse.digest, policy)
      return manual
    })
    show(agent(rollback))
    await button("Agent (Extractor/2.1)").click()
    expect(dialog().element().querySelector("code")?.textContent).toBe(stage.digest)
    expect(dialog().element().querySelector("time")?.dateTime).toBe(timestamp)
    await button("Auf Vor-KI-Version zurücksetzen").click()
    await expect.element(button("Manuell")).toHaveFocus()
    expect(rollback).toHaveBeenCalledExactlyOnceWith(stage.digest)
    expect((await store.read(base.id)).components).toEqual(base.components)
    await button("Manuell").click()
    expect(dialog().element().querySelector("code")?.textContent).toBe(manual.digest)
    await expect.element(button(/Vor-KI/)).not.toBeInTheDocument()
  })

  it("suppresses duplicate writes and keeps agent provenance after a rejected rollback", async () => {
    let reject!: (error: Error) => void
    const response = new Promise<ManualSource>((_, fail) => { reject = fail })
    const rollback = vi.fn(() => response)
    show(agent(rollback))
    await button(/Agent/).click()
    const restore = button(/Vor-KI/)
    await restore.click()
    await expect.element(restore).toHaveAttribute("aria-disabled", "true")
    ;(restore.element() as HTMLButtonElement).click()
    expect(rollback).toHaveBeenCalledOnce()
    reject(new Error("Stale surface version."))
    await expect.element(page.getByRole("alert")).toHaveTextContent("Stale surface version.")
    await expect.element(button(/Agent/)).toBeInTheDocument()
    await expect.element(restore).not.toHaveAttribute("aria-disabled", "true")
  })
})

describe("AX showcase", () => {
  it("returns focus to the locked review action after committing and re-enables it on reset", async () => {
    flushSync(() => root.render(h(AxPatternsView)))
    const trigger = button("Agenten-Vorschlag prüfen")
    await trigger.click()
    await expect.element(dialog()).toBeVisible()
    clock()
    await button("Änderungen freigeben").click()
    advance(5000)
    await expect.element(page.getByRole("status").filter({ hasText: "Übernommen (Version 5)" })).toBeVisible()
    await expect.element(trigger).toHaveFocus()
    await expect.element(trigger).toHaveAttribute("aria-disabled", "true")
    await userEvent.keyboard("{Enter}")
    await expect.element(dialog()).not.toBeInTheDocument()
    await button("Reset").click()
    await expect.element(trigger).toHaveFocus()
    await expect.element(trigger).not.toHaveAttribute("aria-disabled", "true")
  })

  it("follows a chained alias in the swatch and preserves the original token in JSON", async () => {
    const token = tokens.color.background.primary.default
    const original = token.$value
    try {
      token.$value = "{color.background.primary.hover}"
      flushSync(() => root.render(h(AxPatternsView)))
      const card = page.getByRole("article", { name: "Dual-Audience Token color.background.primary.default" })
      const color = tokens.colors.violet["800"].$value
      await expect.element(card.getByText(color)).toBeVisible()
      const swatch = card.element().querySelector<HTMLElement>("[style]")!
      const reference = document.createElement("span")
      reference.style.backgroundColor = color
      expect(swatch.style.backgroundColor).toBe(reference.style.backgroundColor)
      await card.getByRole("button", { name: "W3C JSON" }).click()
      const json = JSON.parse(card.element().querySelector("code")!.textContent!)
      expect(json).toEqual({ color: { background: { primary: { default: token } } } })
    } finally {
      token.$value = original
    }
  })
})

describe("ConfidenceBadge", () => {
  it("maps high, medium, and low scores to action zones and reveals local attribution on click", async () => {
    flushSync(() => root.render(h("div", null,
      h(ConfidenceBadge, { score: 0.96, reason: "IBAN stimmt exakt.", signals: ["Prüfsumme OK"] }),
      h(ConfidenceBadge, { score: 0.74, reason: "Rechnungsnummer weicht ab." }),
      h(ConfidenceBadge, { score: 0.41, reason: "Scan zu unscharf." }),
    )))

    await expect.element(button(/Geprüft/)).toBeInTheDocument()
    await expect.element(button(/Prüfung empfohlen/)).toBeInTheDocument()
    await expect.element(button(/Manuell erfassen/)).toBeInTheDocument()

    await button(/Prüfung empfohlen/).click()
    await expect.element(dialog()).toHaveTextContent("Rechnungsnummer weicht ab.")
    await userEvent.keyboard("{Escape}")
    await expect.element(dialog()).not.toBeInTheDocument()
  })

  it("handles boundary rounding and non-finite scores without misreporting zones", async () => {
    flushSync(() => root.render(h("div", null,
      h(ConfidenceBadge, { score: 0.599, reason: "Knapp unter 60 %." }),
      h(ConfidenceBadge, { score: 0.901, reason: "Knapp über 90 %." }),
      h(ConfidenceBadge, { score: 0.59999, reason: "Below threshold." }),
      h(ConfidenceBadge, { score: 0.90001, reason: "Above threshold." }),
      h(ConfidenceBadge, { score: Number.NEGATIVE_INFINITY, reason: "Not finite." }),
      h(ConfidenceBadge, { score: Number.NaN, reason: "Kein Wert." }),
      h(ConfidenceBadge, { score: Number.POSITIVE_INFINITY, reason: "Ungültig." }),
    )))

    await expect.element(button(/Manuell erfassen \(59,9 % Konfidenz\)/)).toBeInTheDocument()
    await expect.element(button(/Geprüft \(90,1 % Konfidenz\)/)).toBeInTheDocument()
    await expect.element(button(/Manuell erfassen \(< 60 %/)).toBeInTheDocument()
    await expect.element(button(/Geprüft \(> 90 %/)).toBeInTheDocument()
    expect(page.getByRole("button", { name: /Unbekannt \(Konfidenz unbekannt\)/ }).elements()).toHaveLength(3)
  })
})

describe("ToolCallTracker", () => {
  it("announces the active tool step in a live region and supports single-shot graceful abort", async () => {
    const onAbort = vi.fn()
    const steps: ToolCallStep[] = [
      { id: "sap", label: "Suche Lieferanten-ID in SAP", status: "done", durationMs: 420 },
      { id: "vat", label: "Validiere USt-ID", status: "running" },
    ]
    flushSync(() => root.render(h(ToolCallTracker, { steps, isRunning: true, onAbort })))

    await expect.element(page.getByRole("status")).toHaveTextContent("Validiere USt-ID")
    await expect.element(page.getByText("(Abgeschlossen)")).toBeInTheDocument()
    await expect.element(page.getByText("(Läuft)")).toBeInTheDocument()

    const abortBtn = button("Abbrechen")
    await abortBtn.click()
    const pending = button("Abbruch angefordert")
    await expect.element(pending).toHaveAttribute("aria-disabled", "true")
    const element = pending.element() as HTMLButtonElement
    element.click()
    await userEvent.keyboard("{Enter}")
    expect(onAbort).toHaveBeenCalledOnce()
  })

  it("restores focus when the abort button disappears and leaves outside focus alone", async () => {
    const onAbort = vi.fn()
    const onRunEndFocusRestore = vi.fn(() => opener.focus())
    const render = (isRunning: boolean) => flushSync(() =>
      root.render(h(ToolCallTracker, { steps: [], isRunning, onAbort, onRunEndFocusRestore })))

    render(false)
    render(true)
    await expect.element(button("Abbrechen")).toHaveFocus()
    await button("Abbrechen").click()
    render(false)
    expect(onRunEndFocusRestore).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(opener)

    render(true)
    await button("Abbrechen").click()
    expect(onAbort).toHaveBeenCalledTimes(2)
    opener.focus()
    render(false)
    expect(onRunEndFocusRestore).toHaveBeenCalledOnce()
  })

  it.each([{ steps: [] }, { steps: [
    { id: "one", label: "First", status: "pending" },
    { id: "two", label: "Second", status: "pending" },
  ] }] satisfies { steps: ToolCallStep[] }[])("announces preparation before a step is running (%j)", async ({ steps }) => {
    flushSync(() => root.render(h(ToolCallTracker, { steps, isRunning: true })))
    await expect.element(page.getByRole("status")).toHaveTextContent("Ausführung wird vorbereitet")
  })
})

describe("DualAudienceTokenCard", () => {
  it("shows human rationale, agentic useFor/avoidFor rules, and exports nested DTCG JSON", async () => {
    const rawToken = {
      $value: "{colors.violet.700}",
      $type: "color",
      $description: "Primary action in a flow.",
      $extensions: {
        agentic: {
          schemaVersion: 1,
          ruleId: "primary-background",
          ownerTeam: "design-system",
          useFor: ["primary-action"],
          avoidFor: ["decorative-surface"],
        },
      },
    }
    flushSync(() => root.render(h(DualAudienceTokenCard, {
      tokenName: "color.background.primary.default",
      tokenType: "color",
      rawValue: "{colors.violet.700}",
      resolvedValue: "#6d28d9",
      description: "Primary action in a flow.",
      useFor: ["primary-action"],
      avoidFor: ["decorative-surface"],
      ruleId: "primary-background",
      rawToken,
    })))

    await expect.element(page.getByText("Primary action in a flow.")).toBeInTheDocument()
    await expect.element(page.getByText("primary-action")).toBeInTheDocument()
    await expect.element(page.getByText("decorative-surface")).toBeInTheDocument()

    await button("W3C JSON").click()
    await expect.element(page.getByText(/"ownerTeam": "design-system"/)).toBeInTheDocument()
    await expect.element(page.getByText(/"default": \{/)).toBeInTheDocument()
  })
})
