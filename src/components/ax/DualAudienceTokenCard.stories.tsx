import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"

import { resolveTokenValue } from "@/lib/tokens/resolve-dtcg"
import tokens from "@/tokens/tokens.json"
import { DualAudienceTokenCard } from "./DualAudienceTokenCard"

const primary = tokens.color.background.primary.default
const headline = tokens.font.size.xl

const meta = {
  title: "AX/DualAudienceTokenCard",
  component: DualAudienceTokenCard,
} satisfies Meta<typeof DualAudienceTokenCard>

export default meta
type Story = StoryObj<typeof meta>

export const ColorToken: Story = {
  args: {
    tokenName: "color.background.primary.default",
    tokenType: tokens.color.$type,
    rawValue: primary.$value,
    resolvedValue: resolveTokenValue(primary.$value, tokens),
    description: primary.$description,
    useFor: primary.$extensions.agentic.useFor,
    avoidFor: primary.$extensions.agentic.avoidFor,
    ruleId: primary.$extensions.agentic.ruleId,
    maxAgency: primary.$extensions.agentic.maxAgency,
    rawToken: primary,
  },
}

export const DimensionToken: Story = {
  args: {
    tokenName: "font.size.xl",
    tokenType: tokens.font.size.$type,
    rawValue: headline.$value,
    resolvedValue: resolveTokenValue(headline.$value, tokens),
    description: headline.$description,
    ...headline.$extensions.agentic,
    rawToken: headline,
  },
}

export const ExpandedW3CJson: Story = {
  name: "Expanded W3C JSON",
  args: ColorToken.args,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "W3C JSON" }))
    const json = await canvas.findByRole("region", { name: /DTCG JSON/ })
    await expect(json).toBeVisible()
    await expect(JSON.parse(json.textContent ?? "")).toEqual({
      color: { background: { primary: { default: primary } } },
    })
  },
}
