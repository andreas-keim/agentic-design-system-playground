import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { ConfidenceBadge } from "./ConfidenceBadge"

const meta = {
  title: "AX/ConfidenceBadge",
  component: ConfidenceBadge,
  args: {
    score: 0.97,
    reason: "The supplier ID and tax number match the registry entry.",
    sourceLabel: "Supplier registry",
  },
} satisfies Meta<typeof ConfidenceBadge>

export default meta
type Story = StoryObj<typeof meta>

export const High: Story = {}

export const Medium: Story = {
  args: {
    score: 0.78,
    reason: "The tax number matches, but the postal code differs.",
    signals: ["Tax number verified", "Postal code needs review"],
  },
}

export const Low: Story = {
  args: { score: 0.32, reason: "Several suppliers share this name and no tax number is available." },
}

export const Unknown: Story = {
  args: { score: Number.NaN, reason: "The registry did not return a confidence score." },
}

export const OpenPopover: Story = {
  args: Medium.args,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button"))
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog")
    await expect(dialog).toBeVisible()
  },
}
