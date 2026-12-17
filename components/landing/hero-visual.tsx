"use client"

import dynamic from "next/dynamic"
import { useState } from "react"

import { cn } from "@/lib/utils"

/**
 * The hero's illustration: the three.js scene, with a still version of the
 * same page underneath until it is ready, and in its place when WebGL is not
 * available. The legend under it names the three states the scene moves
 * through, which are the editor's own (DESIGN.md §7), so the first thing a
 * visitor learns on the landing page is how to read the workspace.
 */
const RedactionScene = dynamic(
  () => import("./redaction-scene").then((m) => m.RedactionScene),
  { ssr: false }
)

const LEGEND = [
  {
    label: "Suggested",
    swatch: "border border-dashed border-red-border bg-red-soft",
  },
  { label: "Accepted", swatch: "bg-primary" },
  { label: "Removed", swatch: "bg-surface-3 ring-1 ring-border-strong" },
]

export function HeroVisual({ className }: { className?: string }) {
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  return (
    <figure className={cn("relative flex flex-col", className)}>
      <div className="relative min-h-0 flex-1">
        <StillPage
          className={cn(
            "transition-opacity duration-700",
            ready && !failed ? "opacity-0" : "opacity-100"
          )}
        />
        {failed ? null : (
          <RedactionScene
            className={cn(
              "absolute inset-0 transition-opacity duration-700",
              ready ? "opacity-100" : "opacity-0"
            )}
            onReady={() => setReady(true)}
            onFail={() => setFailed(true)}
          />
        )}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] tracking-[0.14em] text-text-muted uppercase">
        {LEGEND.map((item) => (
          <span key={item.label} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn("h-2.5 w-5 rounded-[3px]", item.swatch)}
            />
            {item.label}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

/** The finished page as plain markup: the scene's poster and its fallback. */
function StillPage({ className }: { className?: string }) {
  const rows = [
    [38, 22, 30],
    [26, 18, 34, 12],
    [30, 28, 26],
    [20, 34, 30],
    [36, 24, 22],
    [28, 30, 20],
  ]
  const redacted = new Set(["0-1", "1-2", "3-0", "4-2"])

  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 flex items-center justify-center",
        className
      )}
    >
      <div className="aspect-[1/1.294] h-[82%] max-w-[80%] rotate-[-3deg] rounded-[4px] bg-document p-[9%] shadow-document">
        <div className="mb-[12%] h-[4%] w-[40%] rounded-full bg-[#4b4f57]" />
        <div className="flex flex-col gap-[6%]">
          {rows.map((row, r) => (
            <div key={r} className="flex h-[1.1vh] min-h-1.5 gap-[3%]">
              {row.map((w, c) => (
                <span
                  key={c}
                  style={{ width: `${w}%` }}
                  className={cn(
                    "rounded-full",
                    redacted.has(`${r}-${c}`) ? "bg-surface-3" : "bg-[#c3c7cd]"
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
