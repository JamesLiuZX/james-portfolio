"use client"

import { B, Calculator, cents, int, LineChart, pct, Stats, Table, Takeaway, usd, type Line, type View } from "@/components/calculator"
import { buyFromBook, buyFromMarketMaker, depthForSlippage, worstCase } from "@/lib/market-tools"

/** How much worse than the mid a user may get before they stop coming back. */
const TARGET = 0.005

const DEFAULTS = {
  depth: 2000,
  order: 500,
  price: 0.5,
  levels: 8,
  size: 250,
  step: 1,
}
type Values = typeof DEFAULTS

const RAMP = ["var(--viz-ramp-1)", "var(--viz-ramp-2)", "var(--viz-ramp-3)"]

/** Name a comparison depth by its ratio to the one being tested. */
function nameOf(depth: number, base: number) {
  const r = depth / base
  if (r === 1) return "This depth"
  if (r === 0.25) return "¼ depth"
  if (r === 0.5) return "½ depth"
  return `${+r.toFixed(2)}× depth`
}

function view(v: Values): View {
  const fill = buyFromMarketMaker(v.order, v.price, v.depth)
  const book = buyFromBook(v.order, v.price, v)
  const needed = depthForSlippage(v.order, v.price, TARGET)
  const bill = worstCase(needed)
  const inside = fill.slippage <= TARGET

  const depths = [Math.max(200, v.depth / 4), v.depth, v.depth * 4].filter((d, i, all) => all.indexOf(d) === i)
  const lines = (upTo: number, steps: number, read: (dollars: number, depth: number) => number): Line[] =>
    depths.map((d) => ({
      label: nameOf(d, v.depth),
      color: RAMP[d < v.depth ? 0 : d === v.depth ? 1 : 2],
      main: d === v.depth,
      points: Array.from({ length: steps + 1 }, (_, i) => [(upTo * i) / steps, read((upTo * i) / steps, d)]),
    }))

  const slip = lines(v.order * 3, 60, (dollars, d) => buyFromMarketMaker(dollars, v.price, d).slippage)
  const mine = slip.find((l) => l.main)!.points
  const over = mine.findIndex(([, s]) => s > TARGET)
  const slipTitle =
    over === -1
      ? `At this depth, every order up to ${usd(mine[mine.length - 1][0])} stays inside the 0.5% target.`
      : over <= 1
        ? "At this depth, even a small order slips past the 0.5% target."
        : `At this depth, orders over about ${usd(mine[over - 1][0])} slip past the 0.5% target.`

  return {
    answer: {
      label: "Worst-case cost of this depth",
      value: usd(worstCase(v.depth)),
      unit: "per market",
      tone: inside ? "good" : fill.slippage > 0.03 ? "bad" : "warn",
      status: inside ? "Inside the 0.5% target" : "Over the 0.5% target",
      verdict: (
        <>
          A <B>{usd(v.order)}</B> order fills at an average <B>{cents(fill.average)}</B>, <B>{pct(fill.slippage, 2)}</B> over the{" "}
          {cents(v.price)} mid. {inside ? "The cheapest depth that holds the 0.5% target costs" : "Holding it to 0.5% would cost"}{" "}
          <B>{usd(bill)}</B> per market, worst case.
        </>
      ),
      stats: [
        { label: "Price after the order", value: cents(fill.end), sub: `moved ${((fill.end - v.price) * 100).toFixed(2)}c` },
        {
          label: "Same order on an order book",
          value: book.filled ? pct(book.slippage, 2) : "Not enough",
          sub: book.filled ? `slippage, average ${cents(book.average)}` : `only ${usd(book.spent)} on the book`,
        },
        { label: "Depth for the 0.5% target", value: int(needed), sub: `this market has ${int(v.depth)}` },
      ],
    },
    chart: (
      <Takeaway
        title="Four times the depth flattens the curve. It also costs four times as much."
        note="That trade is the whole liquidity conversation, and it is usually had without either number on the table."
      >
        <LineChart
          lines={lines(v.order * 2, 60, (dollars, d) => buyFromMarketMaker(dollars, v.price, d).end)}
          x={usd}
          y={cents}
          xLabel="Dollars bought"
          from={v.price}
          guide={{ at: v.price, label: "starting mid" }}
        />
        <Stats
          className="mt-5 border-t border-border/70 pt-5"
          items={depths.map((d) => ({ label: nameOf(d, v.depth), value: usd(worstCase(d)), sub: "worst case" }))}
        />
      </Takeaway>
    ),
    breakdown: (
      <>
        <Takeaway title={slipTitle}>
          <LineChart lines={slip} x={usd} y={(s) => pct(s, 1)} xLabel="Order size" from={0} guide={{ at: TARGET, label: "0.5% target" }} />
        </Takeaway>
        <Takeaway
          title={`Listing 40 markets at this standard is a ${usd(bill * 40)} worst-case commitment. Four is ${usd(bill * 4)}.`}
          note="That arithmetic is the argument against a full calendar, and it is more persuasive than any opinion about focus."
        >
          <p className="mb-5 max-w-[64ch] text-[15px] leading-relaxed text-muted-foreground">
            Holding a <B>{usd(v.order)}</B> order at <B>{cents(v.price)}</B> to 0.5% slippage takes depth <B>{int(needed)}</B>, a worst case of{" "}
            <B>{usd(bill)}</B> per market.
          </p>
          <Stats
            items={[
              { label: "One market", value: usd(bill) },
              { label: "Four markets", value: usd(bill * 4) },
              { label: "Forty markets", value: usd(bill * 40) },
            ]}
          />
        </Takeaway>
        <Takeaway
          title={
            book.filled
              ? `A resting book fills this order at ${pct(book.slippage, 2)} slippage, against ${pct(fill.slippage, 2)} from the market maker.`
              : `The resting book cannot fill this order: only ${usd(book.spent)} is on it.`
          }
        >
          <Table
            head={["Venue", "Shares filled", "Average price", "Slippage", "Notes"]}
            numeric={[1, 2, 3]}
            rows={[
              ["Market maker (LMSR)", int(fill.shares), cents(fill.average), pct(fill.slippage, 2), `depth ${int(v.depth)}, worst case ${usd(worstCase(v.depth))}`],
              [
                "Resting book",
                int(book.shares),
                cents(book.average),
                book.filled ? pct(book.slippage, 2) : "n/a",
                book.filled ? `${v.levels} levels of ${int(v.size)} shares` : "order is larger than the book",
              ],
            ]}
          />
        </Takeaway>
      </>
    ),
  }
}

export default function MarketDepth() {
  return (
    <Calculator<Values>
      defaults={DEFAULTS}
      scenarios={[
        { id: "base", label: "Base case" },
        { id: "dead", label: "A dead market", values: { depth: 400, order: 2000, levels: 3, size: 60, step: 3 } },
        { id: "deep", label: "A deep market", values: { depth: 50000, levels: 14, size: 900, step: 0.5 } },
      ]}
      note={(v) => `A ${usd(v.order)} order at ${cents(v.price)}, market depth ${int(v.depth)}, ${v.levels} book levels a side.`}
      controls={[
        { key: "depth", label: "Market depth", hint: "LMSR b", help: "Deeper markets move less per dollar, and cost more to back.", min: 200, max: 100000, step: 200, format: int },
        { key: "order", label: "Order size", help: "What one user puts in.", min: 25, max: 20000, step: 25, format: usd },
      ]}
      more={[
        { key: "price", label: "Starting price", hint: "the mid", help: "Where the market sits before the order.", min: 0.05, max: 0.95, step: 0.01, format: cents },
        { heading: "Order book, for comparison" },
        { key: "levels", label: "Price levels per side", min: 1, max: 20, step: 1, format: int },
        { key: "size", label: "Shares at each level", min: 25, max: 2000, step: 25, format: (n) => `${int(n)} shares` },
        { key: "step", label: "Gap between levels", hint: "tick", min: 0.5, max: 5, step: 0.5, format: (n) => `${n.toFixed(1)}c` },
      ]}
      view={view}
    />
  )
}
