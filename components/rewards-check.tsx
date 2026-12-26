"use client"

import { B, Bars, Calculator, cents, int, Legend, LineChart, pct, SplitBar, Table, Takeaway, usd, type Answer, type View } from "@/components/calculator"
import { FARMER_SPREAD, runProgram, type Program } from "@/lib/market-tools"

const DEFAULTS: Program = {
  pool: 5000,
  maxSpread: 3,
  minSize: 100,
  farmers: 18,
  cancelRate: 0.85,
  honest: 12,
  honestSpread: 1.8,
  honestSize: 900,
  flow: 120000,
  twoSided: true,
  fillFloor: 0,
}

const FLOOR_MAX = 0.6 // the top of the fill-rate slider
const FARMER = "var(--viz-2)"
const HONEST = "var(--viz-1)"

const usd3 = (n: number) => `$${n.toFixed(3)}`

/** The status and the sentence. Both are comparisons the run itself makes. */
function judge(p: Program, r: ReturnType<typeof runProgram>): Pick<Answer, "tone" | "status" | "verdict"> {
  const fillShare = r.farmerFilled / r.filled
  const pool = <B>{usd(p.pool)}</B>

  if (r.farmerReward + r.honestReward <= 0) {
    return { tone: "warn", status: "Nobody qualifies", verdict: "No quote on this book earns anything, so none of the pool is paid." }
  }
  if (p.farmers === 0) {
    return {
      tone: "good",
      status: "No farmers",
      verdict: (
        <>
          With no farmers, honest makers take the whole {pool} pool for <B>{int(r.filled)}</B> filled shares, <B>{usd3(r.costPerShare)}</B> each.
        </>
      ),
    }
  }
  if (!r.farmersQualify) {
    return {
      tone: "good",
      status: "Farmers cut out",
      verdict: (
        <>
          The fill-rate floor cuts the farmers out: their quotes fill only <B>{pct(r.farmerFillRate)}</B> of the trades that reach them, under the{" "}
          <B>{pct(p.fillFloor)}</B> floor. Honest makers split the whole {pool}.
        </>
      ),
    }
  }
  if (p.flow - r.filled > 1) {
    return {
      tone: "bad",
      status: "Trades go unfilled",
      verdict: (
        <>
          Only <B>{int(r.filled)}</B> of the <B>{int(p.flow)}</B> shares traders try to trade each day find a fill: farmers pull their quotes and too few
          honest makers are left. Each filled share costs <B>{usd3(r.costPerShare)}</B>.
        </>
      ),
    }
  }
  // Whole percents, the precision shown, so the status never contradicts the figures beside it.
  if (Math.round((r.farmerReward / p.pool) * 100) <= Math.round(fillShare * 100)) {
    return {
      tone: "good",
      status: "Paid no more than they fill",
      verdict: (
        <>
          Farmers collect <B>{usd(r.farmerReward)}</B> of the {pool} daily pool and fill <B>{pct(fillShare)}</B> of the volume, so they are paid no more
          than they deliver.
        </>
      ),
    }
  }
  const most = r.farmerReward > r.honestReward
  return {
    tone: most ? "bad" : "warn",
    status: most ? "Farmers take most of the pool" : "Paid more than they fill",
    verdict: (
      <>
        Farmers collect <B>{usd(r.farmerReward)}</B> of the {pool} daily pool, and their quotes fill only <B>{pct(r.farmerFillRate)}</B> of the trades
        that reach them.{r.farmerFillRate < FLOOR_MAX && " Set the fill-rate floor above that and they earn nothing."}
      </>
    ),
  }
}

function view(p: Program): View {
  const r = runProgram(p)

  if (!Number.isFinite(r.costPerShare)) {
    return {
      answer: { label: "Shares filled", value: "None", tone: "bad", status: "Nothing fills", verdict: "Nobody is quoting, so nothing fills and no reward is paid." },
    }
  }

  const fillShare = r.farmerFilled / r.filled
  const paidShare = r.farmerReward / p.pool
  const unfilled = 1 - r.filled / p.flow
  const sweep = Array.from({ length: 51 }, (_, i): [number, number] => {
    const cancelRate = i / 50
    return [cancelRate, Math.min(1, runProgram({ ...p, cancelRate }).costPerShare)]
  })
  const [lowest, highest] = [Math.min(...sweep.map((s) => s[1])), Math.max(...sweep.map((s) => s[1]))]
  const flat = highest <= lowest * 1.01

  return {
    answer: {
      label: "Reward pool paid to farmers",
      value: usd(r.farmerReward),
      unit: `of the ${usd(p.pool)} daily pool`,
      ...judge(p, r),
      stats: [
        { label: "Cost per filled share", value: usd3(r.costPerShare), sub: "pool divided by shares filled" },
        { label: "Spread traders actually get", value: cents(r.realSpread / 100), sub: `the book shows ${cents(r.shownSpread / 100)}` },
        { label: "Depth you can trade against", value: int(r.realDepth), sub: `of ${int(r.shownDepth)} shares on the book` },
      ],
    },
    chart: (
      <Takeaway
        title={
          p.farmers === 0
            ? "With no farmers, honest makers collect the whole pool."
            : unfilled * p.flow > 1
              ? `Farmers collect ${pct(paidShare)} of the pool, and ${pct(unfilled)} of the trades find no fill.`
              : `Farmers collect ${pct(paidShare)} of the pool for ${pct(fillShare)} of the fills.`
        }
        note="The published rule pays for quotes close to the midpoint. It has no term for whether the order ever fills."
      >
        <div className="grid gap-6">
          <SplitBar
            title="Where the pool went"
            parts={[
              { label: `Farmers, ${usd(r.farmerReward)}`, share: paidShare, color: FARMER },
              { label: `Honest makers, ${usd(r.honestReward)}`, share: r.honestReward / p.pool, color: HONEST },
            ]}
          />
          <SplitBar
            title="Who filled the trades"
            parts={[
              { label: `Farmers, ${int(r.farmerFilled)} shares`, share: fillShare, color: FARMER },
              { label: `Honest makers, ${int(r.honestFilled)} shares`, share: 1 - fillShare, color: HONEST },
            ]}
          />
        </div>
      </Takeaway>
    ),
    breakdown: (
      <>
        <Takeaway
          title={`The book shows ${int(r.shownDepth)} shares. ${int(r.realDepth)} can actually be traded against.`}
          note="The gap is the part of the book that disappears the moment someone tries to trade against it."
        >
          <Bars
            rows={[
              { label: "Displayed", value: r.shownDepth, text: int(r.shownDepth), color: "var(--viz-ramp-1)" },
              { label: "Fillable", value: r.realDepth, text: int(r.realDepth), color: "var(--viz-ramp-2)" },
            ]}
          />
        </Takeaway>
        <Takeaway
          title={
            flat
              ? `Cost per filled share holds at ${usd3(r.costPerShare)} however often farmers pull out.`
              : `Cost per filled share climbs from ${usd3(sweep[0][1])} to ${highest >= 1 ? "$1 or more" : usd3(highest)} as farmers pull out more.`
          }
          note={
            flat
              ? "The headline number cannot tell a farmed program from a healthy one: it divides the pool by the volume, and the volume is the same either way."
              : "Honest makers cannot absorb the trades farmers walk away from, and cancel rate is the one variable the venue does not control."
          }
        >
          <LineChart
            lines={[{ label: "Cost per filled share", color: HONEST, main: true, points: sweep }]}
            x={(v) => pct(v)}
            y={usd3}
            xLabel="How often farmers pull out"
            from={0}
            guide={flat ? undefined : { at: Math.min(1, r.costPerShare), label: "you are here" }}
          />
        </Takeaway>
        <Takeaway
          title="Farmers hold the two rows nearest the midpoint, where the rule pays most per share."
          note="Farmers sit at exactly the minimum size, so each one commits as little as the rule allows. Quotes past the scoring cutoff are faded: they earn nothing."
        >
          <Ladder p={p} />
        </Takeaway>
        <Takeaway title="Who earned what, and who actually filled">
          <Table
            head={["Group", "Makers", "Score each", "Reward", "Shares filled", "Fill rate", "Qualifies"]}
            numeric={[1, 2, 3, 4, 5]}
            rows={[
              ["Farmers", int(p.farmers), r.farmerScore.toFixed(1), usd(r.farmerReward), int(r.farmerFilled), pct(r.farmerFillRate), r.farmersQualify ? "Yes" : "No"],
              ["Honest makers", int(p.honest), r.honestScore.toFixed(1), usd(r.honestReward), int(r.honestFilled), pct(r.honestFilled > 0 ? 1 : 0), "Yes"],
            ]}
          />
        </Takeaway>
      </>
    ),
  }
}

/** The book around a 50c midpoint: sellers above, buyers below, each row in the colour of who is quoting it. */
function Ladder({ p }: { p: Program }) {
  const honest = [1.5, 1, 0.5].map((k) => p.honestSpread * k)
  const side = (sells: boolean) => {
    const rows = [...honest.map((spread) => ({ spread, size: (p.honest * p.honestSize) / 3, color: HONEST })), { spread: FARMER_SPREAD, size: p.farmers * p.minSize, color: FARMER }].sort(
      (a, b) => b.spread - a.spread,
    )
    return (sells ? rows : rows.reverse()).map((row) => ({ ...row, sells, price: 0.5 + ((sells ? 1 : -1) * row.spread) / 100, earns: row.spread <= p.maxSpread }))
  }
  const rows = [...side(true), ...side(false)].filter((row) => row.size > 0)
  const max = Math.max(...rows.map((row) => row.size), 1)

  return (
    <>
      <div className="grid max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-[13px] tabular-nums">
        <p className="text-right text-muted-foreground">Buyers</p>
        <p className="text-center text-muted-foreground">Price</p>
        <p className="text-muted-foreground">Sellers</p>
        {rows.map((row) => {
          const bar = (
            <span
              title={`${int(row.size)} shares, ${row.earns ? "earns" : "past the cutoff, earns nothing"}`}
              className={row.sells ? "h-4 rounded-r-[4px]" : "h-4 justify-self-end rounded-l-[4px]"}
              style={{ background: row.color, opacity: row.earns ? 1 : 0.35, width: `${Math.max(1, (row.size / max) * 100)}%` }}
            />
          )
          return (
            <div key={row.price} className="contents">
              {row.sells ? <span /> : bar}
              <span className="text-center text-muted-foreground">{cents(row.price)}</span>
              {row.sells ? bar : <span />}
            </div>
          )
        })}
      </div>
      <Legend
        items={[
          { label: "Farmers", color: FARMER },
          { label: "Honest makers", color: HONEST },
          ...(rows.every((row) => row.earns) ? [] : [{ label: "Past the cutoff, earns nothing", color: HONEST, faded: true }]),
        ]}
      />
    </>
  )
}

export default function RewardsCheck() {
  return (
    <Calculator<Program>
      defaults={DEFAULTS}
      scenarios={[
        { id: "base", label: "Base case" },
        { id: "farmed", label: "Looks fine, buys nothing", values: { farmers: 45, minSize: 40, cancelRate: 0.94, honest: 6 } },
        { id: "fixed", label: "With a fill-rate floor", values: { fillFloor: 0.3 } },
      ]}
      note={(v) =>
        `${int(v.farmers)} farmers and ${int(v.honest)} honest makers share a ${usd(v.pool)} daily pool. Farmers pull their quotes ahead of ${pct(v.cancelRate)} of trades.`
      }
      controls={[
        { key: "farmers", label: "Reward farmers", help: "Makers who quote tight at the minimum size and pull the order when a trade arrives.", min: 0, max: 60, step: 1, format: int },
        { key: "cancelRate", label: "How often farmers pull out", help: "The share of incoming trades that find their quotes already gone.", min: 0, max: 0.98, step: 0.02, format: (n) => pct(n) },
        {
          key: "fillFloor",
          label: "Minimum fill rate to earn",
          hint: "the fix",
          help: "Makers whose quotes fill less often than this earn nothing. The published rule has no such term.",
          min: 0,
          max: FLOOR_MAX,
          step: 0.05,
          format: (n) => (n === 0 ? "Off" : pct(n)),
        },
      ]}
      more={[
        { heading: "The program" },
        { key: "pool", label: "Daily reward pool", help: "What the venue pays out each day.", min: 500, max: 20000, step: 500, format: usd },
        { key: "maxSpread", label: "Scoring cutoff", hint: "max spread", help: "Quotes further than this from the midpoint score nothing.", min: 1, max: 6, step: 0.5, format: (n) => `${n}c` },
        { key: "minSize", label: "Minimum order size", help: "The smallest order that earns, in shares.", min: 20, max: 500, step: 20, format: (n) => `${int(n)} shares` },
        { key: "twoSided", type: "switch", label: "Quotes on both sides", help: "Off applies the published penalty: a one-sided score is divided by 3." },
        { heading: "The makers" },
        { key: "honest", label: "Honest makers", help: "Makers who quote wider, at real size, and stay to be filled.", min: 0, max: 40, step: 1, format: int },
        { key: "honestSpread", label: "How wide honest makers quote", help: "They need an edge, so they sit further out than farmers.", min: 0.5, max: 5, step: 0.1, format: (n) => `${n.toFixed(1)}c` },
        { heading: "Trading" },
        { key: "flow", label: "Daily trading flow", help: "Shares traders try to trade each day.", min: 10000, max: 500000, step: 10000, format: (n) => `${int(n / 1000)}k shares` },
      ]}
      view={view}
    />
  )
}
