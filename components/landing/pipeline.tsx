import { Check, X } from "lucide-react"

import { Reveal } from "@/components/landing/reveal"
import { cn } from "@/lib/utils"

/**
 * The four stages a document goes through, each with a small drawing of what
 * that stage does to the page. The drawings are markup, not images, so they
 * use the same tokens as the editor and stay sharp at any size.
 */

const STEPS = [
  {
    n: "01",
    title: "Extract",
    body: "The document's own structure is read — text runs, cells, slides, MIME parts, OCR for scans — not a screenshot of it.",
    art: ExtractArt,
  },
  {
    n: "02",
    title: "Detect",
    body: "Deterministic detectors run first. A model is asked only the contextual question, and a value found once is found everywhere.",
    art: DetectArt,
  },
  {
    n: "03",
    title: "Review",
    body: "Every suggestion carries a category and a confidence. Nothing is removed that a person did not accept.",
    art: ReviewArt,
  },
  {
    n: "04",
    title: "Export & verify",
    body: "A new file is written with the content removed, then re-opened and read like an adversary would. A survivor fails the export.",
    art: VerifyArt,
  },
]

export function Pipeline() {
  return (
    <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <span
        aria-hidden
        className="pipeline-rail absolute top-[92px] right-[12%] left-[12%] hidden h-px lg:block"
      />
      {STEPS.map((step, i) => (
        <Reveal
          as="li"
          key={step.n}
          delay={i * 110}
          className="group relative flex flex-col overflow-hidden rounded-[10px] border border-border bg-card transition-colors duration-200 hover:border-red-border"
        >
          <div className="relative flex h-[184px] items-center justify-center border-b border-border bg-surface-3/60">
            <step.art />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-5">
            <p className="font-mono text-[11px] text-primary">{step.n}</p>
            <h3 className="text-base font-semibold text-white">{step.title}</h3>
            <p className="text-sm leading-relaxed text-text-muted">
              {step.body}
            </p>
          </div>
        </Reveal>
      ))}
    </ol>
  )
}

/** A small page, which every drawing starts from. */
function MiniPage({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex h-[132px] w-[102px] flex-col gap-[7px] rounded-[3px] bg-document p-3 shadow-document transition-transform duration-300 group-hover:-translate-y-1",
        className
      )}
    >
      {children}
    </div>
  )
}

function Bar({ w, className }: { w: string; className?: string }) {
  return (
    <span
      style={{ width: w }}
      className={cn("block h-[5px] rounded-full bg-[#c3c7cd]", className)}
    />
  )
}

function ExtractArt() {
  return (
    <div className="relative">
      <MiniPage className="-rotate-3">
        <Bar w="55%" className="h-[7px] bg-[#4b4f57]" />
        <div className="mt-1 flex flex-col gap-[5px] rounded-[2px] outline outline-1 outline-offset-2 outline-white/0 group-hover:outline-[#4b4f57]/40">
          <Bar w="100%" />
          <Bar w="88%" />
          <Bar w="94%" />
        </div>
        <div className="mt-1 grid grid-cols-3 gap-[3px]">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="h-[9px] rounded-[1px] bg-[#e5e7eb]" />
          ))}
        </div>
        <Bar w="70%" />
      </MiniPage>
      {/* The parts it was read into, lifted off to the side. */}
      <div className="absolute top-3 -right-16 flex flex-col gap-1.5">
        {["text", "table", "meta"].map((part, i) => (
          <span
            key={part}
            style={{ transitionDelay: `${i * 60}ms` }}
            className="rounded-[3px] border border-border-strong bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] text-text-secondary transition-transform duration-300 group-hover:translate-x-1"
          >
            {part}
          </span>
        ))}
      </div>
    </div>
  )
}

function DetectArt() {
  return (
    <MiniPage className="relative overflow-hidden">
      <Bar w="60%" className="h-[7px] bg-[#4b4f57]" />
      <Bar w="100%" />
      <span className="relative block">
        <span className="absolute -top-[15px] left-0 rounded-[2px] bg-primary px-1 font-mono text-[7px] leading-[11px] text-white">
          EMAIL .98
        </span>
        <span className="block h-[9px] w-[72%] rounded-[2px] border border-dashed border-red-border bg-red-soft" />
      </span>
      <Bar w="92%" />
      <Bar w="80%" />
      <span className="block h-[9px] w-[54%] rounded-[2px] border border-dashed border-red-border bg-red-soft" />
      <Bar w="66%" />
      <span className="scan-line pointer-events-none absolute inset-x-0 h-6" />
    </MiniPage>
  )
}

function ReviewArt() {
  const rows = [
    { label: "PERSON", conf: "0.99", accepted: true },
    { label: "IBAN", conf: "0.97", accepted: true },
    { label: "DATE", conf: "0.61", accepted: false },
  ]
  return (
    <div className="flex w-[180px] flex-col gap-1.5">
      {rows.map((row, i) => (
        <div
          key={row.label}
          style={{ transitionDelay: `${i * 70}ms` }}
          className="flex items-center gap-2 rounded-[6px] border border-border bg-surface-2 px-2.5 py-2 transition-transform duration-300 group-hover:translate-x-1"
        >
          <span
            className={cn(
              "h-2 w-8 rounded-[2px]",
              row.accepted
                ? "bg-primary"
                : "border border-dashed border-border-strong"
            )}
          />
          <span className="flex-1 font-mono text-[10px] text-text-secondary">
            {row.label}
          </span>
          <span className="font-mono text-[10px] text-text-muted">
            {row.conf}
          </span>
          <span
            className={cn(
              "flex size-4 items-center justify-center rounded-full",
              row.accepted
                ? "bg-primary text-white"
                : "bg-muted text-text-muted"
            )}
          >
            {row.accepted ? (
              <Check className="size-2.5" />
            ) : (
              <X className="size-2.5" />
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

function VerifyArt() {
  return (
    <div className="relative">
      <MiniPage className="rotate-2">
        <Bar w="58%" className="h-[7px] bg-[#4b4f57]" />
        <Bar w="100%" />
        <span className="block h-[7px] w-[70%] rounded-[2px] bg-surface-3" />
        <Bar w="90%" />
        <Bar w="84%" />
        <span className="block h-[7px] w-[50%] rounded-[2px] bg-surface-3" />
        <Bar w="72%" />
      </MiniPage>
      <span className="absolute -right-5 -bottom-3 flex -rotate-6 items-center gap-1 rounded-[4px] border-2 border-primary bg-card/90 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.12em] text-primary transition-transform duration-300 group-hover:scale-110">
        <Check className="size-3" strokeWidth={3} />
        VERIFIED
      </span>
    </div>
  )
}
