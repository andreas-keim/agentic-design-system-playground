import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"

import { ToolCallTracker, type ToolCallStep } from "./ToolCallTracker"

const lookup: ToolCallStep = { id: "lookup", label: "Find supplier", status: "pending" }
const verify: ToolCallStep = { id: "verify", label: "Verify tax number", status: "pending" }
const draft: ToolCallStep = { id: "draft", label: "Prepare draft", status: "pending" }
const found: ToolCallStep = { ...lookup, status: "done", durationMs: 148 }

const meta = {
  title: "AX/ToolCallTracker",
  component: ToolCallTracker,
  args: { isRunning: false, onAbort: fn() },
} satisfies Meta<typeof ToolCallTracker>

export default meta
type Story = StoryObj<typeof meta>

export const Preparing: Story = {
  args: { isRunning: true, steps: [lookup, verify, draft] },
}

export const Running: Story = {
  args: { isRunning: true, steps: [found, { ...verify, status: "running" }, draft] },
}

export const Completed: Story = {
  args: {
    steps: [found, { ...verify, status: "done", durationMs: 280 }, { ...draft, status: "done", durationMs: 35 }],
  },
}

export const Aborted: Story = {
  args: { steps: [found, { ...verify, status: "aborted" }, draft] },
}

export const Error: Story = {
  args: { steps: [found, { ...verify, status: "error" }, draft] },
}
