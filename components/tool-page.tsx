import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import Footer from "@/components/footer"
import Navbar from "@/components/navbar"
import PageHeader from "@/components/page-header"
import { Disclosure } from "@/components/calculator"

const SOURCE = "https://github.com/JamesLiuZX/james-portfolio/blob/main/lib/market-tools.ts"

export interface Tool {
  title: string
  question: string
  intro: string
  how: string[]
  formulas: { label: string; expr: string }[]
  sources?: { label: string; href: string }[]
  next: { title: string; question: string; href: string }
}

/** One market tool: the question, the calculator, and how it works underneath. */
export default function ToolPage({ tool, children }: { tool: Tool; children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="min-h-screen">
        <PageHeader
          eyebrow="Market Design Toolkit"
          title={tool.title}
          lede={
            <>
              <span className="text-foreground">{tool.question}</span> {tool.intro}
            </>
          }
          backHref="/projects"
          backLabel="All projects"
        />
        <section className="shell pb-24 md:pb-32">
          {children}
          <Disclosure summary="How this works" className="border-b">
            <div className="grid max-w-[44rem] gap-4 text-[17px] leading-relaxed text-muted-foreground">
              {tool.how.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <dl className="grid gap-3 rounded-xl bg-surface-muted p-5 text-sm">
                {tool.formulas.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd className="font-mono text-foreground">{f.expr}</dd>
                  </div>
                ))}
              </dl>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
                {[...(tool.sources ?? []), { label: "The arithmetic, as code", href: SOURCE }].map((s) => (
                  <li key={s.href}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-brand underline-offset-4 hover:underline">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </Disclosure>

          <Link href={tool.next.href} className="card-surface group mt-10 flex items-center justify-between gap-6 p-6 hover:border-brand/30">
            <span>
              <span className="block text-sm text-muted-foreground">The other tool</span>
              <span className="mt-1 block text-lg font-semibold tracking-tight">{tool.next.title}</span>
              <span className="mt-1 block text-[15px] text-muted-foreground">{tool.next.question}</span>
            </span>
            <ArrowUpRight aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-brand" />
          </Link>
        </section>
      </main>
      <Footer />
    </>
  )
}
