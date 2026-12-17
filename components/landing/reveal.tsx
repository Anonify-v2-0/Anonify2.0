"use client"

import { useEffect, useRef, type ElementType, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * Fades and lifts its content into place the first time it scrolls into view
 * (DESIGN.md §18, "hero entrance"). The hidden starting state is CSS behind
 * `@media (scripting: enabled)`, so without JavaScript nothing is ever hidden,
 * and with reduced motion it is a plain fade.
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className,
  children,
}: {
  as?: ElementType
  delay?: number
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        element.dataset.shown = ""
        observer.disconnect()
      },
      { rootMargin: "0px 0px -10% 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      data-reveal=""
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(className)}
    >
      {children}
    </Tag>
  )
}
