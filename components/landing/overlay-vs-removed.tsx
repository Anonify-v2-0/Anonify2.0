import { Check, Clipboard, X } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Why a black box is not a redaction, drawn as layers.
 *
 * On the left, what an overlay tool exports: two layers, the page with the
 * text still on it and a separate layer of boxes above. The boxes lift off,
 * over and over, and the value is right there under them; the clipboard line
 * shows what "select all, copy" gets out of that file.
 *
 * On the right, what Anonify exports: one layer. The value is not under the
 * bar, because the bar is where the characters were — there is nothing on
 * top to lift, and the
 * clipboard gets the marker the exporter writes in their place.
 * (lib/redaction/apply.ts, DEFAULT_LABEL.)
 *
 * The values are invented, and the IBAN is the published example number.
 */

type Part = string | { value: string; width: string }

const LETTER: Part[][] = [
  ["Dear ", { value: "Margaret Ellison", width: "9.4em" }, ","],
  ["please transfer to ", { value: "DE89 3704 0044 0532", width: "11.4em" }],
  ["or call ", { value: "+44 20 7946 0958", width: "9.6em" }, " today."],
]

const LINE = "flex flex-wrap items-center gap-y-1 whitespace-pre"

/** The page with its text, the bottom layer in both drawings. */
function Page({ mode }: { mode: "live" | "removed" }) {
  return (
    <div className="flex h-full flex-col gap-2.5 rounded-[6px] bg-document p-5 text-[12.5px] leading-6 text-document-foreground shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] sm:p-6 sm:text-[13.5px]">
      <span className="mb-1 h-2.5 w-24 rounded-full bg-[#4b4f57]" />
      {LETTER.map((line, i) => (
        <p key={i} className={LINE}>
          {line.map((part, j) =>
            typeof part === "string" ? (
              <span key={j}>{part}</span>
            ) : mode === "live" ? (
              <span
                key={j}
                style={{ width: part.width }}
                className="inline-block rounded-[2px] bg-red-soft font-semibold text-primary"
              >
                {part.value}
              </span>
            ) : (
              <span
                key={j}
                role="img"
                aria-label="removed"
                style={{ width: part.width }}
                className="inline-block h-[1.15em] rounded-[2px] bg-[#111214]"
              />
            )
          )}
        </p>
      ))}
      <span className="mt-auto h-1.5 w-2/3 rounded-full bg-[#d4d6da]" />
      <span className="h-1.5 w-1/2 rounded-full bg-[#d4d6da]" />
    </div>
  )
}

/** The overlay tool's top layer: boxes only, in exactly the values' places. */
function Boxes() {
  return (
    <div className="flex h-full flex-col gap-2.5 rounded-[6px] border border-dashed border-white/25 bg-white/[0.03] p-5 text-[12.5px] leading-6 sm:p-6 sm:text-[13.5px]">
      <span className="mb-1 h-2.5 w-24 opacity-0" />
      {LETTER.map((line, i) => (
        <p key={i} className={LINE} aria-hidden>
          {line.map((part, j) =>
            typeof part === "string" ? (
              <span key={j} className="opacity-0">
                {part}
              </span>
            ) : (
              <span
                key={j}
                style={{ width: part.width }}
                className="inline-block rounded-[2px] bg-[#111214] text-transparent shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
              >
                {part.value}
              </span>
            )
          )}
        </p>
      ))}
    </div>
  )
}

function Stage({
  children,
  top,
  bottom,
  bottomRed,
}: {
  children: React.ReactNode
  top: string
  bottom: string
  bottomRed?: boolean
}) {
  return (
    <div className="layer-stage relative h-[280px] sm:h-[320px]">
      <div
        aria-hidden
        className="layer-iso absolute top-1/2 left-1/2 h-[210px] w-[330px] sm:h-[230px] sm:w-[380px]"
      >
        {children}
      </div>
      <p className="absolute top-2 left-0 flex items-center gap-2 font-mono text-[10px] tracking-[0.08em] text-text-muted uppercase">
        <span className="font-semibold text-text-secondary">Layer 2</span>
        {top}
      </p>
      <p
        className={cn(
          "absolute right-0 bottom-2 flex items-center gap-2 font-mono text-[10px] tracking-[0.08em] uppercase",
          bottomRed ? "text-primary" : "text-text-muted"
        )}
      >
        <span className="font-semibold text-text-secondary">Layer 1</span>
        {bottom}
      </p>
    </div>
  )
}

function Clip({
  leaks,
  children,
}: {
  leaks: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 rounded-[8px] border border-border bg-surface-3 px-4 py-3">
      <Clipboard
        aria-hidden
        className={cn(
          "mt-0.5 size-4 shrink-0",
          leaks ? "text-primary" : "text-text-muted"
        )}
      />
      <p className="min-w-0 font-mono text-[11.5px] leading-relaxed text-text-secondary">
        <span className="text-text-muted">Select all → copy: </span>
        {children}
      </p>
    </div>
  )
}

const LEAK = "rounded-[2px] bg-primary px-0.5 text-white"

export function OverlayVsRemoved() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* ── The overlay tool ───────────────────────────────────── */}
      <figure className="group/card flex flex-col gap-4 rounded-[14px] border border-border bg-card p-5 sm:p-6">
        <figcaption className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-text-secondary">
              <X className="size-3.5" />
            </span>
            A box drawn on top
          </span>
          <span className="font-mono text-[11px] text-text-muted">
            2 layers
          </span>
        </figcaption>

        <Stage top="the boxes" bottom="the text — still here" bottomRed>
          <div className="layer absolute inset-0">
            <Page mode="live" />
          </div>
          <div className="layer layer-lift absolute inset-0">
            <Boxes />
          </div>
        </Stage>

        <Clip leaks>
          Dear <span className={LEAK}>Margaret Ellison</span>, please transfer
          to <span className={LEAK}>DE89 3704 0044 0532</span>…
        </Clip>
      </figure>

      {/* ── Anonify ────────────────────────────────────────────── */}
      <figure className="flex flex-col gap-4 rounded-[14px] border border-red-border/70 bg-card p-5 sm:p-6">
        <figcaption className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-white">
              <Check className="size-3.5" />
            </span>
            Anonify removes it
          </span>
          <span className="font-mono text-[11px] text-text-muted">1 layer</span>
        </figcaption>

        <Stage top="none — nothing on top" bottom="the characters are gone">
          <div className="layer absolute inset-0">
            <Page mode="removed" />
          </div>
        </Stage>

        <Clip leaks={false}>
          Dear [REDACTED], please transfer to [REDACTED]…
        </Clip>
      </figure>
    </div>
  )
}
