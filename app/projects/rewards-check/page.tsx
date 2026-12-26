import type { Metadata } from "next"
import RewardsCheck from "@/components/rewards-check"
import ToolPage, { type Tool } from "@/components/tool-page"

const tool: Tool = {
  title: "Rewards Check",
  question: "Is your liquidity-rewards program buying real liquidity?",
  intro:
    "A rewards program pays makers for quoting tight, whether or not their orders ever fill. Pick a scenario to see how much of the pool goes to quotes that vanish when someone tries to trade.",
  how: [
    "A liquidity-rewards calculator built on Polymarket's published quadratic scoring rule. It prices what the pool bought: dollars paid for each share that filled, and who collected them.",
    "The rule pays a resting order for its size and for how tight it quotes, and tightness is squared, so the tightest quotes earn far more. It has no term for whether the order ever fills. That single gap is the whole farming surface, and this page makes it visible in dollars.",
    "Farmers sit as close to the midpoint as the tick allows, at exactly the minimum size, and pull their quotes when trades arrive. Honest makers quote wider, at real size, and stay to be filled.",
    "The scoring function is the published rule, read again on 26 December 2026. How the makers behave is a model, and the fill mechanics are the part you should argue with. Polymarket now also makes orders rest for a while before they count, on markets where trades are delayed. This page leaves that out: it asks how long an order stood, not whether it filled.",
  ],
  formulas: [
    { label: "Score for one order", expr: "((max spread − order spread) / max spread)² × order size, and zero past the max spread" },
    { label: "Two-sided quoting, with the midpoint between 10c and 90c", expr: "min(Q_one, Q_two), or a third of the better side" },
    { label: "Payout", expr: "daily pool × score / total score of everyone who qualifies" },
    { label: "Shares a farmer fills", expr: "trades that reach them × (1 − how often they pull out)" },
    { label: "Cost per filled share", expr: "daily pool / shares filled" },
    { label: "Fill-rate floor, the proposed fix", expr: "a group whose fill rate is below the floor earns no reward" },
  ],
  sources: [
    { label: "Polymarket: liquidity rewards", href: "https://docs.polymarket.com/programs/liquidity-rewards" },
    { label: "Start Polymarket: reward farming", href: "https://startpolymarket.com/strategies/reward-farming/" },
  ],
  next: {
    title: "Market Depth Budget",
    question: "What does it cost to make a market feel alive?",
    href: "/projects/market-depth",
  },
}

export const metadata: Metadata = {
  title: "Rewards Check: what a liquidity program buys",
  description:
    "Polymarket's published maker-rewards rule, run on your numbers: who collects the pool, who fills the trades, and what a fill-rate floor changes.",
}

export default function RewardsCheckPage() {
  return (
    <ToolPage tool={tool}>
      <RewardsCheck />
    </ToolPage>
  )
}
