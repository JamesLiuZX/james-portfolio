import type { Metadata } from "next"
import MarketDepth from "@/components/market-depth"
import ToolPage, { type Tool } from "@/components/tool-page"

const tool: Tool = {
  title: "Market Depth Budget",
  question: "What does it cost to make a market feel alive?",
  intro:
    "A thin market moves against every order, and users notice. Pick a scenario to see what one order pays over the mid, and what it costs to make that number small.",
  how: [
    "An LMSR sandbox that turns a liquidity complaint into a budget line. Set the slippage a user should feel, read off the subsidy it costs, and see the resting depth that would match it.",
    "It uses Hanson's LMSR because its worst-case subsidy has a closed form, which puts a liquidity decision in a budget line. Then it prices the same order against a thin order book, so you can read off how much resting depth a given subsidy is worth.",
    "Worst-case subsidy is b times ln 2. That is the number to take into the budget conversation, because it is the largest cheque the market maker can ever be asked to write. Nothing here is simulated: the same inputs give the same answer every time.",
  ],
  formulas: [
    { label: "Cost function, binary market (q is net YES shares)", expr: "C(q) = b × ln(1 + e^(q/b))" },
    { label: "Marginal price", expr: "p(q) = 1 / (1 + e^(−q/b))" },
    { label: "Worst-case subsidy", expr: "b × ln 2" },
  ],
  next: {
    title: "Rewards Check",
    question: "Is your liquidity-rewards program buying real liquidity?",
    href: "/projects/rewards-check",
  },
}

export const metadata: Metadata = {
  title: "Market Depth Budget: what a liquid market costs",
  description:
    "Set the slippage a user should feel and read off the subsidy it costs. An LMSR calculator that turns “this market feels dead” into a budget line.",
}

export default function MarketDepthPage() {
  return (
    <ToolPage tool={tool}>
      <MarketDepth />
    </ToolPage>
  )
}
