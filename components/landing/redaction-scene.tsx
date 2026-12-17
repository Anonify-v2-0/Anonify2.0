"use client"

import { useEffect, useRef } from "react"

/**
 * The landing page's hero: a document being redacted, in three.js.
 *
 * It is the product's own loop, drawn in the product's own visual language
 * (DESIGN.md §7), so the motion explains something rather than decorating:
 *
 *   scan     a red beam reads the page top to bottom
 *   suggest  each value it passes gets a dashed red outline and a category tag
 *   accept   the suggestions are accepted one by one and fill solid red
 *   export   the content itself lifts off the page as particles; what stays
 *            behind is an empty bar, not a rectangle over live text
 *   verify   the export is re-read and stamped
 *
 * The page is a 2D canvas used as a texture, so its "text" stays crisp at any
 * tilt and is redrawn only while something on it is changing. Rendering pauses
 * when the hero is off screen or the tab is hidden, and a viewer who asked for
 * reduced motion gets one still frame of the finished state instead of a loop.
 *
 * three.js is imported inside the effect, so it is a separate chunk that loads
 * after the page is interactive, and never on the server.
 */

/** One cycle of the loop, in seconds. */
const CYCLE = 10

/** Where each phase starts and ends inside a cycle. */
const T = {
  scanStart: 0.6,
  scanEnd: 3.4,
  acceptStart: 3.8,
  acceptStep: 0.32,
  exportAt: 6.4,
  verifyAt: 7.4,
  fadeOut: 9.3,
}

const PAGE_W = 3.2
const PAGE_H = PAGE_W * 1.294
const TEX_W = 1024
const TEX_H = Math.round(TEX_W * 1.294)

type Span = {
  x: number
  y: number
  w: number
  h: number
  label: string
  /** Order of acceptance, which is not the order the scan finds them in. */
  order: number
}

type Word = { x: number; y: number; w: number; h: number; dark?: boolean }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3)

/** A small deterministic generator, so the page is the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** Lays out an abstract letter: letterhead, address block, paragraphs. */
function layout() {
  const rand = seeded(7)
  const words: Word[] = []
  const spans: Span[] = []
  const margin = 92
  const right = TEX_W - margin
  const lineH = 40
  const wordH = 13

  // Letterhead and the sender block on the right.
  words.push({ x: margin, y: 88, w: 210, h: 30, dark: true })
  words.push({ x: right - 230, y: 90, w: 230, h: wordH })
  words.push({ x: right - 180, y: 120, w: 180, h: wordH })
  words.push({ x: right - 205, y: 150, w: 205, h: wordH })

  // The recipient: a name, an address, a date — the obvious finds.
  const recipient: Array<[number, string | null]> = [
    [260, "PERSON"],
    [320, "ADDRESS"],
    [190, null],
  ]
  recipient.forEach(([w, label], i) => {
    const y = 236 + i * lineH
    words.push({ x: margin, y, w, h: wordH })
    if (label) spans.push({ x: margin, y, w, h: wordH, label, order: 0 })
  })
  spans.push({
    x: right - 170,
    y: 236,
    w: 170,
    h: wordH,
    label: "DATE",
    order: 0,
  })
  words.push({ x: right - 170, y: 236, w: 170, h: wordH })

  // A subject line.
  words.push({ x: margin, y: 392, w: 420, h: 18, dark: true })

  // Paragraphs, with a few values planted in them.
  const planted: Record<string, string> = {
    "0-1": "EMAIL",
    "1-3": "IBAN",
    "2-0": "PHONE",
    "2-4": "CREDENTIAL",
  }
  let y = 466
  for (let p = 0; p < 4; p++) {
    const lines = 4 + Math.floor(rand() * 2)
    for (let l = 0; l < lines; l++) {
      const last = l === lines - 1
      const end = last
        ? margin + (right - margin) * (0.35 + rand() * 0.3)
        : right
      let x = margin
      let index = 0
      const label = planted[`${p}-${l}`]
      const target = label ? 1 + Math.floor(rand() * 3) : -1
      while (x < end - 30) {
        const w = Math.min(end - x, 34 + rand() * 96)
        if (w < 24) break
        if (index === target) {
          const sw = Math.min(end - x, label === "IBAN" ? 230 : 180)
          words.push({ x, y, w: sw, h: wordH, dark: true })
          spans.push({ x, y, w: sw, h: wordH, label, order: 0 })
          x += sw + 14
        } else {
          words.push({ x, y, w, h: wordH })
          x += w + 14
        }
        index++
      }
      y += lineH
    }
    y += 34
  }

  // The signature line.
  words.push({ x: margin, y: y + 20, w: 150, h: wordH })
  words.push({ x: margin, y: y + 60, w: 230, h: 18, dark: true })
  spans.push({ x: margin, y: y + 60, w: 230, h: 18, label: "PERSON", order: 0 })

  // Accept in a shuffled order, as a reviewer would.
  const order = spans.map((_, i) => i).sort(() => rand() - 0.5)
  order.forEach((spanIndex, i) => (spans[spanIndex].order = i))

  return { words, spans }
}

/** Where each span stands at time `t` in a cycle, each from 0 to 1. */
function spanState(span: Span, t: number) {
  const scanY = scanProgress(t) * TEX_H
  const found = t >= T.scanStart && scanY >= span.y ? 1 : 0
  const suggested = found ? easeOut((t - foundAt(span)) / 0.35) : 0
  const acceptAt = T.acceptStart + span.order * T.acceptStep
  const accepted = easeOut((t - acceptAt) / 0.25)
  const exported = easeOut((t - T.exportAt - span.order * 0.06) / 0.5)
  return { suggested, accepted, exported }
}

function scanProgress(t: number) {
  return clamp01((t - T.scanStart) / (T.scanEnd - T.scanStart))
}

function foundAt(span: Span) {
  return T.scanStart + (span.y / TEX_H) * (T.scanEnd - T.scanStart)
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawPage(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  spans: Span[],
  t: number,
  font: string
) {
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  const covered = (word: Word) =>
    spans.find((s) => s.x === word.x && s.y === word.y)

  for (const word of words) {
    const span = covered(word)
    if (span) {
      // The value itself fades out as it is exported: the content is removed.
      const { exported } = spanState(span, t)
      ctx.globalAlpha = 1 - exported
    }
    ctx.fillStyle = word.dark ? "#4b4f57" : "#c3c7cd"
    roundRect(ctx, word.x, word.y, word.w, word.h, word.h / 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  for (const span of spans) {
    const { suggested, accepted, exported } = spanState(span, t)
    if (suggested <= 0) continue
    const pad = 6
    const x = span.x - pad
    const y = span.y - pad
    const w = span.w + pad * 2
    const h = span.h + pad * 2

    // Suggestion: a soft red tint and a dashed red edge.
    ctx.fillStyle = `rgba(255, 0, 0, ${0.1 * suggested * (1 - accepted)})`
    roundRect(ctx, x, y, w, h, 4)
    ctx.fill()
    if (accepted < 1) {
      ctx.setLineDash([7, 5])
      ctx.lineWidth = 2
      ctx.strokeStyle = `rgba(255, 0, 0, ${0.65 * suggested * (1 - accepted)})`
      ctx.stroke()
      ctx.setLineDash([])
    }

    // Accepted: solid red. Exported: an empty charcoal bar where it was.
    if (accepted > 0) {
      const r = Math.round(255 + (17 - 255) * exported)
      const g = Math.round(0 + (18 - 0) * exported)
      const b = Math.round(0 + (20 - 0) * exported)
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${accepted})`
      roundRect(ctx, x, y, w * accepted, h, 4)
      ctx.fill()
    }

    // The category tag, until the decision is made.
    const tag = suggested * (1 - accepted)
    if (tag > 0.01) {
      ctx.font = `600 19px ${font}`
      const text = span.label
      const tw = ctx.measureText(text).width + 18
      ctx.globalAlpha = tag
      ctx.fillStyle = "#ff0000"
      roundRect(ctx, x, y - 31, tw, 27, 5)
      ctx.fill()
      ctx.fillStyle = "#ffffff"
      ctx.fillText(text, x + 9, y - 11)
      ctx.globalAlpha = 1
    }
  }

  // The verification stamp, once the export has been re-read.
  const stamp = easeOut((t - T.verifyAt) / 0.45)
  if (stamp > 0) {
    ctx.save()
    ctx.translate(TEX_W - 300, TEX_H - 150)
    ctx.rotate(-0.06)
    const s = 1.25 - 0.25 * stamp
    ctx.scale(s, s)
    ctx.globalAlpha = stamp
    ctx.lineWidth = 4
    ctx.strokeStyle = "#ff0000"
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)"
    roundRect(ctx, -170, -44, 340, 88, 10)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = "#ff0000"
    ctx.textAlign = "center"
    ctx.font = `700 26px ${font}`
    ctx.fillText("VERIFIED", 0, -4)
    ctx.font = `500 15px ${font}`
    ctx.fillText("0 VALUES SURVIVED", 0, 24)
    ctx.restore()
  }
}

/** A soft round sprite, for the particles and the shadow. */
function radialTexture(inner: string, outer: string, size = 128) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const ctx = canvas.getContext("2d")!
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  )
  gradient.addColorStop(0, inner)
  gradient.addColorStop(1, outer)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return canvas
}

/** The scan beam: a bright red line with a glow that trails above it. */
function beamTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 8
  canvas.height = 256
  const ctx = canvas.getContext("2d")!
  const gradient = ctx.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, "rgba(255, 0, 0, 0)")
  gradient.addColorStop(0.9, "rgba(255, 0, 0, 0.22)")
  gradient.addColorStop(0.985, "rgba(255, 60, 60, 1)")
  gradient.addColorStop(1, "rgba(255, 0, 0, 0)")
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 8, 256)
  return canvas
}

export function RedactionScene({
  className,
  onReady,
  onFail,
}: {
  className?: string
  onReady?: () => void
  onFail?: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let cleanup = () => {}

    void (async () => {
      let THREE: typeof import("three")
      try {
        THREE = await import("three")
      } catch {
        onFail?.()
        return
      }
      if (disposed) return

      let renderer: import("three").WebGLRenderer
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        })
      } catch {
        onFail?.()
        return
      }

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.domElement.setAttribute("aria-hidden", "true")
      renderer.domElement.style.display = "block"
      container.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
      camera.position.set(0, 0, 9)

      const disposables: Array<{ dispose: () => void }> = []
      const track = <D extends { dispose: () => void }>(d: D) => {
        disposables.push(d)
        return d
      }

      // ── The document ────────────────────────────────────────────────
      const { words, spans } = layout()
      const pageCanvas = document.createElement("canvas")
      pageCanvas.width = TEX_W
      pageCanvas.height = TEX_H
      const pageCtx = pageCanvas.getContext("2d")!
      const font =
        getComputedStyle(document.body).fontFamily || "system-ui, sans-serif"
      const pageTexture = track(new THREE.CanvasTexture(pageCanvas))
      pageTexture.colorSpace = THREE.SRGBColorSpace
      pageTexture.anisotropy = renderer.capabilities.getMaxAnisotropy()

      const rig = new THREE.Group()
      scene.add(rig)
      const doc = new THREE.Group()
      rig.add(doc)

      const pageGeometry = track(new THREE.PlaneGeometry(PAGE_W, PAGE_H))

      // Two sheets behind, so it reads as a document and not a card.
      ;[
        { color: "#d4d6da", x: 0.22, y: -0.16, z: -0.16, r: 0.05 },
        { color: "#eceef0", x: 0.11, y: -0.08, z: -0.08, r: 0.022 },
      ].forEach((sheet) => {
        const mesh = new THREE.Mesh(
          pageGeometry,
          track(
            new THREE.MeshBasicMaterial({
              color: sheet.color,
              transparent: true,
            })
          )
        )
        mesh.position.set(sheet.x, sheet.y, sheet.z)
        mesh.rotation.z = sheet.r
        doc.add(mesh)
      })

      const page = new THREE.Mesh(
        pageGeometry,
        track(
          new THREE.MeshBasicMaterial({ map: pageTexture, transparent: true })
        )
      )
      doc.add(page)

      // A soft shadow under the stack, and a faint red warmth behind it.
      const shadowTexture = track(
        new THREE.CanvasTexture(
          radialTexture("rgba(0,0,0,0.75)", "rgba(0,0,0,0)")
        )
      )
      const shadow = new THREE.Mesh(
        track(new THREE.PlaneGeometry(PAGE_W * 1.9, PAGE_H * 1.6)),
        track(
          new THREE.MeshBasicMaterial({
            map: shadowTexture,
            transparent: true,
            depthWrite: false,
          })
        )
      )
      shadow.position.set(0.35, -0.3, -0.9)
      rig.add(shadow)

      const glowTexture = track(
        new THREE.CanvasTexture(
          radialTexture("rgba(255,0,0,0.5)", "rgba(255,0,0,0)")
        )
      )
      const glow = new THREE.Mesh(
        track(new THREE.PlaneGeometry(PAGE_W * 2.6, PAGE_H * 1.9)),
        track(
          new THREE.MeshBasicMaterial({
            map: glowTexture,
            transparent: true,
            opacity: 0.12,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      )
      glow.position.set(-0.2, 0.2, -1.6)
      rig.add(glow)

      // ── The scan beam ───────────────────────────────────────────────
      const beamHeight = 0.9
      const beamMaterial = track(
        new THREE.MeshBasicMaterial({
          map: track(new THREE.CanvasTexture(beamTexture())),
          // Normal blending: an additive red is invisible on a white page.
          transparent: true,
          depthWrite: false,
          opacity: 0,
        })
      )
      const beam = new THREE.Mesh(
        track(new THREE.PlaneGeometry(PAGE_W, beamHeight)),
        beamMaterial
      )
      beam.position.z = 0.02
      doc.add(beam)

      // ── Particles: the removed content, and dust in the room ────────
      const sprite = track(
        new THREE.CanvasTexture(
          radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)", 64)
        )
      )

      const SHARDS = 700
      const shardPositions = new Float32Array(SHARDS * 3)
      const shardVelocity = new Float32Array(SHARDS * 3)
      const shardLife = new Float32Array(SHARDS)
      const shardGeometry = track(new THREE.BufferGeometry())
      shardGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(shardPositions, 3)
      )
      const shardMaterial = track(
        new THREE.PointsMaterial({
          color: "#ff2a2a",
          size: 0.055,
          map: sprite,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0.95,
        })
      )
      const shards = new THREE.Points(shardGeometry, shardMaterial)
      doc.add(shards)
      let nextShard = 0
      shardLife.fill(0)
      for (let i = 0; i < SHARDS; i++) shardPositions[i * 3 + 2] = -50

      const toLocal = (px: number, py: number) => ({
        x: (px / TEX_W - 0.5) * PAGE_W,
        y: (0.5 - py / TEX_H) * PAGE_H,
      })

      const burst = (span: Span) => {
        const count = Math.round(18 + span.w / 6)
        for (let i = 0; i < count; i++) {
          const k = nextShard
          nextShard = (nextShard + 1) % SHARDS
          const p = toLocal(
            span.x + Math.random() * span.w,
            span.y + Math.random() * span.h
          )
          shardPositions[k * 3] = p.x
          shardPositions[k * 3 + 1] = p.y
          shardPositions[k * 3 + 2] = 0.03
          shardVelocity[k * 3] = 0.5 + Math.random() * 1.4
          shardVelocity[k * 3 + 1] = (Math.random() - 0.3) * 0.9
          shardVelocity[k * 3 + 2] = 0.4 + Math.random() * 1.6
          shardLife[k] = 1
        }
      }

      const DUST = 260
      const dustPositions = new Float32Array(DUST * 3)
      const dustRand = seeded(11)
      for (let i = 0; i < DUST; i++) {
        dustPositions[i * 3] = (dustRand() - 0.5) * 14
        dustPositions[i * 3 + 1] = (dustRand() - 0.5) * 9
        dustPositions[i * 3 + 2] = -6 + dustRand() * 7
      }
      const dustGeometry = track(new THREE.BufferGeometry())
      dustGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(dustPositions, 3)
      )
      const dust = new THREE.Points(
        dustGeometry,
        track(
          new THREE.PointsMaterial({
            color: "#9ca3af",
            size: 0.03,
            map: sprite,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
          })
        )
      )
      scene.add(dust)

      // ── Sizing ──────────────────────────────────────────────────────
      const resize = () => {
        const { clientWidth: w, clientHeight: h } = container
        if (w === 0 || h === 0) return
        renderer.setSize(w, h, false)
        renderer.domElement.style.width = `${w}px`
        renderer.domElement.style.height = `${h}px`
        camera.aspect = w / h
        // Keep the whole page in frame on a tall, narrow container.
        camera.position.z =
          camera.aspect < 0.85 ? 9 * (0.85 / camera.aspect) : 9
        camera.updateProjectionMatrix()
      }
      const resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(container)
      resize()

      // ── Pointer tilt ────────────────────────────────────────────────
      const pointer = { x: 0, y: 0 }
      const tilt = { x: 0, y: 0 }
      const onPointer = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect()
        pointer.x = clamp01((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = clamp01((event.clientY - rect.top) / rect.height) * 2 - 1
      }
      if (!reducedMotion) window.addEventListener("pointermove", onPointer)

      // ── The loop ────────────────────────────────────────────────────
      let lastDrawn = -1
      const exportedSpans = new Set<Span>()

      const frame = (elapsed: number, dt: number) => {
        const t = elapsed % CYCLE
        if (t < lastDrawn) exportedSpans.clear()

        // Redraw the page only while something on it is changing.
        const changing =
          lastDrawn < 0 ||
          t < lastDrawn ||
          (t >= T.scanStart && t <= T.verifyAt + 0.6)
        if (changing) {
          drawPage(pageCtx, words, spans, t, font)
          pageTexture.needsUpdate = true
        }
        lastDrawn = t

        for (const span of spans) {
          const at = T.exportAt + span.order * 0.06
          if (t >= at && !exportedSpans.has(span)) {
            exportedSpans.add(span)
            if (!reducedMotion) burst(span)
          }
        }

        // The beam travels the page during the scan, then fades.
        const scan = scanProgress(t)
        const scanning = t >= T.scanStart && t <= T.scanEnd + 0.3
        beamMaterial.opacity = scanning
          ? Math.min(1, (t - T.scanStart) / 0.2) *
            (1 - clamp01((t - T.scanEnd) / 0.3))
          : 0
        beam.position.y = PAGE_H / 2 - scan * PAGE_H - beamHeight / 2 + 0.02

        // The whole document fades and comes back at the end of a cycle.
        const fade = 1 - easeOut((t - T.fadeOut) / 0.5) + easeOut(t / 0.4) - 1
        doc.children.forEach((child) => {
          if (child === beam || child === shards) return
          const material = (child as import("three").Mesh)
            .material as import("three").MeshBasicMaterial
          material.opacity = clamp01(fade)
        })

        // Shards drift up and towards the viewer, and burn out.
        for (let i = 0; i < SHARDS; i++) {
          if (shardLife[i] <= 0) continue
          shardLife[i] -= dt * 0.75
          shardVelocity[i * 3 + 1] += dt * 0.5
          shardPositions[i * 3] += shardVelocity[i * 3] * dt
          shardPositions[i * 3 + 1] += shardVelocity[i * 3 + 1] * dt
          shardPositions[i * 3 + 2] += shardVelocity[i * 3 + 2] * dt
          if (shardLife[i] <= 0) shardPositions[i * 3 + 2] = -50
        }
        shardGeometry.attributes.position.needsUpdate = true
        shardMaterial.opacity = 0.95

        // A slow float and a tilt that leans towards the pointer.
        tilt.x += (pointer.y * 0.12 - tilt.x) * Math.min(1, dt * 3)
        tilt.y += (pointer.x * 0.2 - tilt.y) * Math.min(1, dt * 3)
        rig.rotation.set(0.1 + tilt.x, -0.38 + tilt.y, 0.035)
        rig.position.y = Math.sin(elapsed * 0.6) * 0.06
        rig.position.x = 0.1

        dust.rotation.y = elapsed * 0.012
        dust.position.y = Math.sin(elapsed * 0.2) * 0.1

        renderer.render(scene, camera)
      }

      if (reducedMotion) {
        // One still frame of the finished, verified page.
        frame(T.verifyAt + 1, 0)
        onReady?.()
        cleanup = () => {
          resizeObserver.disconnect()
        }
        const redraw = new ResizeObserver(() => renderer.render(scene, camera))
        redraw.observe(container)
        const previous = cleanup
        cleanup = () => {
          previous()
          redraw.disconnect()
        }
      } else {
        let visible = true
        let raf = 0
        let elapsed = 0
        let last = performance.now()

        const tick = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000)
          last = now
          elapsed += dt
          frame(elapsed, dt)
          raf = requestAnimationFrame(tick)
        }
        const start = () => {
          if (raf || !visible || document.hidden) return
          last = performance.now()
          raf = requestAnimationFrame(tick)
        }
        const stop = () => {
          cancelAnimationFrame(raf)
          raf = 0
        }

        const intersection = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          if (visible) start()
          else stop()
        })
        intersection.observe(container)
        const onVisibility = () => (document.hidden ? stop() : start())
        document.addEventListener("visibilitychange", onVisibility)

        frame(0, 0)
        onReady?.()
        start()

        cleanup = () => {
          stop()
          intersection.disconnect()
          resizeObserver.disconnect()
          document.removeEventListener("visibilitychange", onVisibility)
          window.removeEventListener("pointermove", onPointer)
        }
      }

      const teardown = cleanup
      cleanup = () => {
        teardown()
        disposables.forEach((d) => d.dispose())
        renderer.dispose()
        renderer.domElement.remove()
      }
      if (disposed) cleanup()
    })()

    return () => {
      disposed = true
      cleanup()
    }
    // The callbacks are read once, when the scene starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} className={className} />
}
