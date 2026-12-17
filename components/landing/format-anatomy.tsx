"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState, type KeyboardEvent } from "react"

import { KIND_ICONS } from "@/components/documents/kind-icon"
import { FORMAT_ANATOMY } from "@/components/landing/format-anatomy-data"
import { cn } from "@/lib/utils"

/**
 * "What it reads": a tab per format and the format taken apart in 3D.
 *
 * It walks through the formats on its own while it is on screen, until the
 * visitor picks one; then it stays where they put it. With reduced motion it
 * never advances by itself.
 */
const FormatAnatomyScene = dynamic(
  () => import("./format-anatomy-scene").then((m) => m.FormatAnatomyScene),
  { ssr: false }
)

const CYCLE_MS = 6500

export function FormatAnatomy() {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(false)
  const [failed, setFailed] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (picked) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const root = rootRef.current
    if (!root) return
    let timer = 0
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer)
      if (!entry.isIntersecting) return
      timer = window.setInterval(
        () => setIndex((i) => (i + 1) % FORMAT_ANATOMY.length),
        CYCLE_MS
      )
    })
    observer.observe(root)
    return () => {
      observer.disconnect()
      window.clearInterval(timer)
    }
  }, [picked])

  const choose = (i: number) => {
    setPicked(true)
    setIndex(i)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + FORMAT_ANATOMY.length) % FORMAT_ANATOMY.length
    choose(next)
    const tab =
      tabsRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]
    tab?.focus()
  }

  const format = FORMAT_ANATOMY[index]

  return (
    <div
      ref={rootRef}
      className="relative overflow-hidden rounded-[14px] border border-border bg-surface-3/70"
    >
      <div
        aria-hidden
        className="anatomy-floor pointer-events-none absolute inset-0"
      />

      <div
        ref={tabsRef}
        role="tablist"
        aria-label="Formats"
        onKeyDown={onKeyDown}
        className="relative z-10 flex [scrollbar-width:none] gap-1.5 overflow-x-auto border-b border-border p-3"
      >
        {FORMAT_ANATOMY.map((entry, i) => {
          const Icon = KIND_ICONS[entry.kinds[0]]
          const selected = i === index
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`anatomy-tab-${entry.id}`}
              aria-selected={selected}
              aria-controls="anatomy-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => choose(i)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 overflow-hidden rounded-full px-3.5 py-2 text-xs font-medium transition-colors duration-200",
                selected
                  ? "bg-primary text-white"
                  : "text-text-secondary hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon aria-hidden className="size-3.5" />
              {entry.name}
              {/* How long until it moves on by itself. */}
              {selected && !picked ? (
                <span
                  key={index}
                  aria-hidden
                  className="anatomy-progress absolute inset-x-0 bottom-0 h-0.5 bg-white/60"
                  style={{ animationDuration: `${CYCLE_MS}ms` }}
                />
              ) : null}
            </button>
          )
        })}
      </div>

      <div
        id="anatomy-panel"
        role="tabpanel"
        aria-labelledby={`anatomy-tab-${format.id}`}
        className="relative pt-28 sm:pt-24 lg:pt-0"
      >
        <div className="pointer-events-none absolute top-6 left-6 z-10 flex max-w-[16rem] flex-col gap-2 sm:top-8 sm:left-8">
          <p
            key={format.id + "-n"}
            className="anatomy-fade font-mono text-[11px] tracking-[0.14em] text-primary uppercase"
          >
            {format.layers.length} layers · {format.name}
          </p>
          <p
            key={format.id}
            className="anatomy-fade text-xl leading-snug font-semibold text-white sm:text-2xl"
          >
            {format.tagline}
          </p>
          {/* How to read the drawing. */}
          <ul className="mt-4 hidden flex-col gap-2.5 text-[11px] text-text-muted lg:flex">
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-4 rounded-[2px] bg-document" />
              What you see
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-4 rounded-[2px] border border-border-strong bg-[#26292f]" />
              What travels with the file
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-2.5 w-4 rounded-[2px] bg-primary" />
              Found, and removed on export
            </li>
          </ul>
        </div>

        {failed ? (
          <ul className="relative flex flex-col gap-2 px-6 pt-28 pb-8 sm:px-8">
            {format.layers.map((layer) => (
              <li
                key={layer.label}
                className="flex items-baseline justify-between gap-4 rounded-[8px] border border-border bg-card px-4 py-3"
              >
                <span className="text-sm text-white">{layer.label}</span>
                <span className="font-mono text-[11px] text-text-muted">
                  {layer.address}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <FormatAnatomyScene
            index={index}
            onFail={() => setFailed(true)}
            className="h-[400px] sm:h-[500px] lg:ml-[27%] lg:h-[560px]"
          />
        )}

        {/* The same information, for anyone not reading the drawing. */}
        <ul className="sr-only">
          {format.layers.map((layer) => (
            <li key={layer.label}>
              {layer.label}: {layer.address}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
