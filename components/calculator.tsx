"use client"

import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { ChevronDown, CircleAlert, CircleCheck, CircleX } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The frame both market tools share: named scenarios, one answer, the two or
 * three assumptions that move it, one chart, and the rest a click away. The
 * page is prerendered with the first scenario, so the answer is there before
 * any script runs.
 */

export const int = (n: number) => Math.round(n).toLocaleString("en-US")
export const usd = (n: number) => `$${int(n)}`
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`
export const cents = (n: number) => `${(n * 100).toFixed(1)}c`

/** A computed value inside a sentence. */
export const B = ({ children }: { children: ReactNode }) => (
  <b className="font-semibold tabular-nums text-foreground">{children}</b>
)

type Inputs = object

export interface Range<V> {
  key: keyof V & string
  label: string
  hint?: string
  help?: string
  min: number
  max: number
  step: number
  format: (value: number) => string
}
export interface Switch<V> {
  key: keyof V & string
  type: "switch"
  label: string
  help?: string
}
export type Control<V> = Range<V> | Switch<V> | { heading: string }

export interface Scenario<V> {
  id: string
  label: string
  /** Laid over the defaults. */
  values?: Partial<V>
}

export interface Answer {
  label: string
  value: string
  unit?: string
  tone: "good" | "warn" | "bad"
  status: string
  verdict: ReactNode
  stats?: { label: string; value: string; sub?: string }[]
}

export interface View {
  answer: Answer
  chart?: ReactNode
  breakdown?: ReactNode
}

export function Calculator<V extends Inputs>({
  defaults,
  scenarios,
  note,
  controls,
  more,
  view,
}: {
  defaults: V
  scenarios: Scenario<V>[]
  note: (values: V) => string
  controls: Range<V>[]
  more: Control<V>[]
  view: (values: V) => View
}) {
  const start = (id: string): V => ({ ...defaults, ...scenarios.find((s) => s.id === id)?.values })
  const [scenario, setScenario] = useState(scenarios[0].id)
  const [values, setValues] = useState<V>(() => start(scenarios[0].id))
  const [edited, setEdited] = useState(false)

  const pick = (id: string) => {
    setScenario(id)
    setValues(start(id))
    setEdited(false)
  }
  const set = (key: keyof V & string, value: number | boolean) => {
    setValues((now) => ({ ...now, [key]: value }))
    setEdited(true)
  }

  const { answer, chart, breakdown } = view(values)
  const label = scenarios.find((s) => s.id === scenario)?.label

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div role="group" aria-label="Scenario" className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border/70 bg-surface-muted p-1">
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={!edited && s.id === scenario}
              onClick={() => pick(s.id)}
              className={cn(
                "min-h-[40px] shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
                !edited && s.id === scenario
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {edited ? `Your own numbers, starting from “${label}”.` : note(values)}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,64fr)_minmax(0,36fr)]">
        <AnswerCard {...answer} />
        <Assumptions values={values} controls={controls} more={more} onChange={set} onReset={() => pick(scenario)} />
        {chart}
      </div>

      {breakdown && (
        <Disclosure summary="See the full breakdown" className="mt-10">
          <div className="grid grid-cols-1 gap-6">{breakdown}</div>
        </Disclosure>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- answer --- */

const TONE = {
  good: { icon: CircleCheck, className: "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300" },
  warn: { icon: CircleAlert, className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  bad: { icon: CircleX, className: "bg-red-600/10 text-red-800 dark:text-red-300" },
}

function AnswerCard({ label, value, unit, tone, status, verdict, stats = [] }: Answer) {
  const { icon: Icon, className } = TONE[tone]
  const id = useId()
  return (
    <section aria-labelledby={id} className="card-surface min-w-0 p-6 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={id} className="text-[15px] font-medium text-muted-foreground">
          {label}
        </h2>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-sm font-medium", className)}>
          <Icon aria-hidden="true" className="h-4 w-4" />
          {status}
        </span>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-5xl font-semibold tracking-tight md:text-6xl">{value}</span>
        {unit && <span className="text-lg font-medium text-muted-foreground">{unit}</span>}
      </p>
      <p aria-live="polite" aria-atomic="true" className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-muted-foreground">
        {verdict}
      </p>
      {stats.length > 0 && <Stats items={stats} className="mt-6 border-t border-border/70 pt-5" />}
    </section>
  )
}

export function Stats({ items, className }: { items: { label: string; value: string; sub?: string }[]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 sm:grid-cols-3", className)}>
      {items.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="text-[13px] font-medium text-muted-foreground">{s.label}</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight">{s.value}</dd>
          {s.sub && <dd className="text-[13px] text-muted-foreground">{s.sub}</dd>}
        </div>
      ))}
    </dl>
  )
}

/* -------------------------------------------------------- assumptions --- */

function Assumptions<V extends Inputs>({
  values,
  controls,
  more,
  onChange,
  onReset,
}: {
  values: V
  controls: Range<V>[]
  more: Control<V>[]
  onChange: (key: keyof V & string, value: number | boolean) => void
  onReset: () => void
}) {
  const row = (c: Control<V>) =>
    "heading" in c ? (
      <p key={c.heading} className="pt-1 text-[13px] font-semibold">
        {c.heading}
      </p>
    ) : (
      <Field key={c.key} control={c} value={values[c.key] as number | boolean} onChange={(v) => onChange(c.key, v)} />
    )

  return (
    <aside
      aria-label="Assumptions"
      className="min-w-0 rounded-2xl border border-border/70 bg-surface-muted p-5 md:p-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">Assumptions</h2>
        <button type="button" onClick={onReset} className="-m-2 p-2 text-sm font-medium text-brand underline-offset-4 hover:underline">
          Reset
        </button>
      </div>
      <div className="mt-5 grid gap-5">{controls.map(row)}</div>
      <details className="group mt-5 border-t border-border/70 pt-1">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
          More assumptions
          <ChevronDown aria-hidden="true" className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-5 pb-1 pt-2">{more.map(row)}</div>
      </details>
    </aside>
  )
}

function Field<V>({
  control: c,
  value,
  onChange,
}: {
  control: Range<V> | Switch<V>
  value: number | boolean
  onChange: (value: number | boolean) => void
}) {
  const id = useId()
  const help = c.help && (
    <p id={`${id}-help`} className="text-[13px] leading-snug text-muted-foreground">
      {c.help}
    </p>
  )
  const described = c.help ? `${id}-help` : undefined

  if ("type" in c) {
    return (
      <div className="grid gap-1.5">
        <label htmlFor={id} className="flex min-h-[32px] cursor-pointer items-center gap-3 text-[15px] font-medium">
          <input
            id={id}
            type="checkbox"
            checked={Boolean(value)}
            aria-describedby={described}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          {c.label}
        </label>
        {help}
      </div>
    )
  }

  const text = c.format(Number(value))
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-medium leading-snug">
          {c.label}
          {c.hint && <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{c.hint}</span>}
        </label>
        <span aria-hidden="true" className="shrink-0 text-sm font-semibold tabular-nums">
          {text}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={c.min}
        max={c.max}
        step={c.step}
        value={Number(value)}
        aria-valuetext={text}
        aria-describedby={described}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 w-full cursor-pointer accent-brand"
      />
      {help}
    </div>
  )
}

/* -------------------------------------------------------------- cards --- */

export function Disclosure({ summary, children, className }: { summary: string; children: ReactNode; className?: string }) {
  return (
    <details className={cn("group border-t border-border", className)}>
      <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown aria-hidden="true" className="h-5 w-5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-8 pt-2">{children}</div>
    </details>
  )
}

/** A card whose title states the takeaway. */
export function Takeaway({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-surface min-w-0 p-5 md:p-7">
      <h3 className="max-w-[60ch] text-[17px] font-semibold leading-snug">{title}</h3>
      <div className="mt-5 min-w-0">{children}</div>
      {note && <p className="mt-4 max-w-[64ch] text-sm leading-relaxed text-muted-foreground">{note}</p>}
    </section>
  )
}

export function Table({ head, rows, numeric = [] }: { head: string[]; rows: string[][]; numeric?: number[] }) {
  const align = (i: number) => (numeric.includes(i) ? "text-right" : "text-left")
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse whitespace-nowrap text-sm tabular-nums">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("border-b border-border px-3 py-2.5 text-[13px] font-medium text-muted-foreground first:pl-0", align(i))}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="border-b border-border/60 py-2.5 pr-3 text-left font-medium">
                    {c}
                  </th>
                ) : (
                  <td key={i} className={cn("border-b border-border/60 px-3 py-2.5 text-muted-foreground", align(i))}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------- charts --- */
/* The colours are --viz-* in globals.css: one validated pair, one ramp.    */

export function Legend({ items }: { items: { label: string; color: string; faded?: boolean }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted-foreground">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: it.color, opacity: it.faded ? 0.35 : 1 }} />
          {it.label}
        </li>
      ))}
    </ul>
  )
}

/** Round axis steps: 0, 5, 10 and never 0, 4.7, 9.4. */
function ticks(lo: number, hi: number, about = 5): number[] {
  const raw = (hi - lo) / about || 1
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw * 0.999) ?? 10) * mag
  const first = Math.floor(lo / step + 1e-9)
  const last = Math.ceil(hi / step - 1e-9)
  return Array.from({ length: Math.max(1, last - first) + 1 }, (_, i) => (first + i) * step)
}

export interface Line {
  label: string
  color: string
  /** The line the page is about. The others are there to compare. */
  main?: boolean
  points: [number, number][]
}

/** Lines that share their x values, with a crosshair that reads all of them. */
export function LineChart({
  lines,
  x,
  y,
  xLabel,
  from,
  guide,
}: {
  lines: Line[]
  x: (v: number) => string
  y: (v: number) => string
  xLabel: string
  /** Where the y axis starts. */
  from: number
  guide?: { at: number; label: string }
}) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(680)
  const [near, setNear] = useState<number | null>(null)

  useEffect(() => {
    if (!box.current) return
    const seen = new ResizeObserver(([entry]) => setW(Math.max(260, Math.round(entry.contentRect.width))))
    seen.observe(box.current)
    return () => seen.disconnect()
  }, [])

  const wide = w > 520
  const h = 270
  const m = { t: 12, r: wide && lines.length > 1 ? 82 : 14, b: 46, l: 50 }
  const xs = lines[0].points.map((p) => p[0])
  const x1 = xs[xs.length - 1]
  const top = Math.max(guide?.at ?? from, ...lines.flatMap((l) => l.points.map((p) => p[1])))
  const rows = ticks(from, top)
  const [y0, y1] = [rows[0], rows[rows.length - 1]]
  const cols = Array.from({ length: wide ? 6 : 4 }, (_, i) => xs[0] + ((x1 - xs[0]) * i) / (wide ? 5 : 3))
  const sx = (v: number) => m.l + ((v - xs[0]) / (x1 - xs[0] || 1)) * (w - m.l - m.r)
  const sy = (v: number) => m.t + (1 - (v - y0) / (y1 - y0 || 1)) * (h - m.t - m.b)

  // Names go at the line ends only where they do not run into each other. The legend always has them.
  const ends = lines.map((l) => sy(l.points[l.points.length - 1][1])).sort((a, b) => a - b)
  const named = wide && lines.length > 1 && ends.every((e, i) => i === 0 || e - ends[i - 1] >= 15)

  const move = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setNear(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (xs.length - 1)))
  }

  return (
    <>
      <div ref={box} className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`${lines.map((l) => l.label).join(", ")}, by ${xLabel.toLowerCase()}. The numbers are in the table below.`} className="block overflow-visible text-[11px] tabular-nums">
          {rows.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={w - m.r} y1={sy(v)} y2={sy(v)} stroke="var(--viz-grid)" />
              <text x={m.l - 8} y={sy(v) + 4} textAnchor="end" className="fill-muted-foreground">
                {y(v)}
              </text>
            </g>
          ))}
          {cols.map((v, i) => (
            <text key={i} x={sx(v)} y={h - m.b + 18} textAnchor={i === cols.length - 1 && !(wide && lines.length > 1) ? "end" : "middle"} className="fill-muted-foreground">
              {x(v)}
            </text>
          ))}
          <text x={m.l + (w - m.l - m.r) / 2} y={h - 6} textAnchor="middle" className="fill-muted-foreground text-[12px]">
            {xLabel}
          </text>
          {guide && (
            <>
              <line x1={m.l} x2={w - m.r} y1={sy(guide.at)} y2={sy(guide.at)} strokeWidth={1.5} strokeDasharray="6 4" className="stroke-muted-foreground" />
              <text x={w - m.r - 4} y={sy(guide.at) - 6} textAnchor="end" className="fill-muted-foreground text-[12px] font-medium">
                {guide.label}
              </text>
            </>
          )}
          {lines.map((l) => (
            <path key={l.label} d={l.points.map(([a, b], i) => `${i ? "L" : "M"}${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join("")} fill="none" stroke={l.color} strokeWidth={l.main ? 3 : 2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {named &&
            lines.map((l) => (
              <text key={l.label} x={w - m.r + 8} y={sy(l.points[l.points.length - 1][1]) + 4} className={cn("text-[12px]", l.main ? "fill-foreground font-semibold" : "fill-muted-foreground")}>
                {l.label}
              </text>
            ))}
          {near !== null && (
            <g>
              <line x1={sx(xs[near])} x2={sx(xs[near])} y1={m.t} y2={h - m.b} className="stroke-muted-foreground" />
              {lines.map((l) => (
                <circle key={l.label} cx={sx(l.points[near][0])} cy={sy(l.points[near][1])} r={4.5} fill={l.color} strokeWidth={2} className="stroke-surface" />
              ))}
            </g>
          )}
          <rect x={m.l} y={m.t} width={w - m.l - m.r} height={h - m.t - m.b} fill="transparent" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setNear(null)} />
        </svg>
        {near !== null && (
          <div className="pointer-events-none absolute top-2 z-10 rounded-xl border border-border bg-surface px-3 py-2 text-[13px] shadow-lg" style={sx(xs[near]) > w / 2 ? { right: w - sx(xs[near]) + 12 } : { left: sx(xs[near]) + 12 }}>
            <p className="tabular-nums text-muted-foreground">{x(xs[near])}</p>
            {lines.map((l) => (
              <p key={l.label} className="flex items-center gap-2 whitespace-nowrap">
                <span aria-hidden="true" className="h-0.5 w-3 rounded" style={{ background: l.color }} />
                <b className="font-semibold tabular-nums">{y(l.points[near][1])}</b>
                {lines.length > 1 && <span className="text-muted-foreground">{l.label}</span>}
              </p>
            ))}
          </div>
        )}
      </div>
      {lines.length > 1 && <Legend items={lines.map((l) => ({ label: l.label, color: l.color }))} />}
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-[32px] cursor-pointer items-center text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground">The same numbers as a table</summary>
        <div className="mt-2">
          <Table
            head={[xLabel, ...lines.map((l) => l.label)]}
            rows={Array.from({ length: 7 }, (_, i) => Math.round((i * (xs.length - 1)) / 6)).map((i) => [x(xs[i]), ...lines.map((l) => y(l.points[i][1]))])}
            numeric={lines.map((_, i) => i + 1)}
          />
        </div>
      </details>
    </>
  )
}

/** One whole in two parts, with the amounts in the legend. */
export function SplitBar({ title, parts }: { title: string; parts: { label: string; share: number; color: string }[] }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] font-medium">{title}</p>
      <div className="mt-2 flex h-7 gap-0.5" role="img" aria-label={`${title}: ${parts.map((p) => p.label).join(", ")}`}>
        {parts
          .filter((p) => p.share > 0)
          .map((p) => (
            <span
              key={p.label}
              title={p.label}
              className="flex min-w-[3px] items-center rounded-[4px] px-2 text-[13px] font-semibold text-white"
              style={{ background: p.color, flex: `${p.share} 0 0`, padding: p.share < 0.09 ? 0 : undefined }}
            >
              {p.share >= 0.09 && pct(p.share)}
            </span>
          ))}
      </div>
      <Legend items={parts} />
    </div>
  )
}

/** Two or three amounts against each other. */
export function Bars({ rows }: { rows: { label: string; value: number; text: string; color: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1e-9)
  return (
    <dl className="grid max-w-2xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-5 min-w-[2px] rounded-r-[4px]" style={{ background: r.color, width: `${(r.value / max) * 78}%` }} />
            <b className="font-semibold tabular-nums">{r.text}</b>
          </dd>
        </div>
      ))}
    </dl>
  )
}
