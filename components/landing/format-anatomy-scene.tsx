"use client"

import { useEffect, useRef, useState } from "react"

import {
  FORMAT_ANATOMY,
  type Layer,
  type LayerKind,
} from "@/components/landing/format-anatomy-data"
import { cn } from "@/lib/utils"

/**
 * A format, taken apart: its layers pulled away from each other in 3D, the
 * visible document on top and every place a value can hide beneath it. A red
 * plane then passes down through the stack and the values light up layer by
 * layer — which is what extraction and the export sweep both do.
 *
 * Each layer is a plane with a 2D canvas texture drawn for its kind (a grid, a
 * slide, a content stream…). The labels are DOM, pinned to each layer's corner
 * by projecting it every frame, so they stay crisp and readable by assistive
 * technology. three.js is imported inside the effect, after hydration.
 */

const PLATE_W = 3.4
const PLATE_H = 2.4
const TEX_W = 680
const TEX_H = 480
const GAP = 0.8

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3)

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

// ── Drawing the layers ──────────────────────────────────────────────────

type Palette = {
  bg: string
  bar: string
  dark: string
  text: string
  value: string
  line: string
}

const LIGHT: Palette = {
  bg: "#ffffff",
  bar: "#cdd0d5",
  dark: "#4b4f57",
  text: "#4b4f57",
  value: "#4b4f57",
  line: "#e5e7eb",
}

const DARK: Palette = {
  bg: "rgba(38, 41, 47, 0.84)",
  bar: "#4a4f57",
  dark: "#7a7f88",
  text: "#b8b5bc",
  value: "#9ca1aa",
  line: "#3a3e45",
}

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function value(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  found: boolean,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (found) {
    ctx.fillStyle = "#ff0000"
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 4)
    ctx.fill()
  } else {
    ctx.fillStyle = p.value
    rr(ctx, x, y, w, h, h / 2)
    ctx.fill()
  }
}

/** Rows of word-shaped bars, with values at "row-word" positions. */
function prose(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  found: boolean,
  rand: () => number,
  opts: {
    x: number
    y: number
    w: number
    rows: number
    lh?: number
    h?: number
    values?: string[]
  }
) {
  const { x, y, w, rows, lh = 34, h = 11, values = [] } = opts
  for (let r = 0; r < rows; r++) {
    let cx = x
    const end = r === rows - 1 ? x + w * (0.4 + rand() * 0.3) : x + w
    let c = 0
    while (cx < end - 24) {
      const ww = Math.min(end - cx, 30 + rand() * 80)
      if (values.includes(`${r}-${c}`)) {
        const vw = Math.min(end - cx, 110)
        value(ctx, p, found, cx, y + r * lh, vw, h)
        cx += vw + 12
      } else {
        ctx.fillStyle = p.bar
        rr(ctx, cx, y + r * lh, ww, h, h / 2)
        ctx.fill()
        cx += ww + 12
      }
      c++
    }
  }
}

/** Monospace lines, where «…» marks a value. */
function code(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  found: boolean,
  lines: string[]
) {
  const size = lines.some((l) => l.length > 30) ? 23 : 27
  ctx.font = `500 ${size}px ${MONO}`
  ctx.textBaseline = "middle"
  const lh = size * 1.75
  // Anchored to the near edge: the layer above hides the far half of this one.
  const top = TEX_H - 56 - (lines.length - 1) * lh
  lines.forEach((line, i) => {
    let x = 44
    const y = top + i * lh
    line.split(/(«[^»]*»)/).forEach((part) => {
      if (!part) return
      const isValue = part.startsWith("«")
      const text = isValue ? part.slice(1, -1) : part
      const w = ctx.measureText(text).width
      if (isValue && found) {
        ctx.fillStyle = "#ff0000"
        rr(ctx, x - 4, y - size * 0.72, w + 8, size * 1.44, 4)
        ctx.fill()
        ctx.fillStyle = "#ffffff"
      } else {
        ctx.fillStyle = isValue ? (p === LIGHT ? "#111214" : "#e5e7eb") : p.text
      }
      ctx.fillText(text, x, y)
      x += w
    })
  })
}

function grid(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  found: boolean,
  values: string[],
  hatched?: { row: number; col: number }
) {
  const cols = 6
  const rows = 7
  const x0 = 40
  const y0 = 40
  const cw = (TEX_W - 80) / cols
  const ch = (TEX_H - 80) / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * cw
      const y = y0 + r * ch
      if (r === 0) {
        ctx.fillStyle = p === LIGHT ? "#f1f2f4" : "#23262b"
        ctx.fillRect(x, y, cw, ch)
      }
      if (hatched && (r === hatched.row || c === hatched.col) && r > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(x, y, cw, ch)
        ctx.clip()
        ctx.strokeStyle = "rgba(163, 160, 167, 0.22)"
        ctx.lineWidth = 2
        for (let k = -ch; k < cw; k += 12) {
          ctx.beginPath()
          ctx.moveTo(x + k, y + ch)
          ctx.lineTo(x + k + ch, y)
          ctx.stroke()
        }
        ctx.restore()
      }
      const key = `${r}-${c}`
      if (values.includes(key)) {
        value(ctx, p, found, x + 12, y + ch / 2 - 6, cw - 30, 12)
      } else {
        ctx.fillStyle = r === 0 ? p.dark : p.bar
        rr(
          ctx,
          x + 12,
          y + ch / 2 - 5,
          (cw - 30) * (0.45 + ((r * 7 + c * 3) % 5) / 10),
          10,
          5
        )
        ctx.fill()
      }
    }
  }
  ctx.strokeStyle = p.line
  ctx.lineWidth = 2
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath()
    ctx.moveTo(x0 + c * cw, y0)
    ctx.lineTo(x0 + c * cw, y0 + rows * ch)
    ctx.stroke()
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath()
    ctx.moveTo(x0, y0 + r * ch)
    ctx.lineTo(x0 + cols * cw, y0 + r * ch)
    ctx.stroke()
  }
}

function photo(ctx: CanvasRenderingContext2D, dim: boolean) {
  const sky = ctx.createLinearGradient(0, 0, 0, TEX_H)
  sky.addColorStop(0, dim ? "#2a2d33" : "#cfd6de")
  sky.addColorStop(0.62, dim ? "#202328" : "#e8ebee")
  sky.addColorStop(0.63, dim ? "#1a1c20" : "#9aa1a9")
  sky.addColorStop(1, dim ? "#141619" : "#7d848c")
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, TEX_W, TEX_H)
  ctx.fillStyle = dim ? "#33373e" : "#5b6068"
  // A person.
  ctx.beginPath()
  ctx.arc(200, 190, 44, 0, Math.PI * 2)
  ctx.fill()
  rr(ctx, 140, 244, 120, 190, 50)
  ctx.fill()
  // A car, and its plate.
  rr(ctx, 360, 250, 260, 110, 24)
  ctx.fill()
  ctx.fillStyle = dim ? "#4b4f57" : "#f4f4f5"
  rr(ctx, 440, 320, 100, 26, 4)
  ctx.fill()
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  visible: boolean,
  found: boolean,
  seed: number
) {
  const p = visible ? LIGHT : DARK
  const rand = seeded(seed)
  ctx.clearRect(0, 0, TEX_W, TEX_H)
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  const kind: LayerKind = layer.kind
  switch (kind) {
    case "page": {
      ctx.fillStyle = p.dark
      rr(ctx, 44, 44, 220, 18, 9)
      ctx.fill()
      prose(ctx, p, found, rand, {
        x: 44,
        y: 100,
        w: TEX_W - 88,
        rows: 10,
        values: ["1-2", "4-1", "7-3"],
      })
      break
    }
    case "header": {
      value(ctx, p, found, 44, 40, 150, 12)
      ctx.fillStyle = p.bar
      rr(ctx, TEX_W - 224, 40, 180, 12, 6)
      ctx.fill()
      ctx.setLineDash([10, 8])
      ctx.strokeStyle = p.dark
      ctx.lineWidth = 2
      ctx.strokeRect(44, 86, TEX_W - 88, TEX_H - 186)
      ctx.setLineDash([])
      ctx.fillStyle = p.text
      ctx.font = `500 20px ${MONO}`
      ctx.textAlign = "center"
      ctx.fillText("body", TEX_W / 2, TEX_H / 2 - 4)
      ctx.textAlign = "left"
      ctx.fillStyle = p.bar
      rr(ctx, 44, TEX_H - 60, 120, 12, 6)
      ctx.fill()
      value(ctx, p, found, TEX_W - 264, TEX_H - 60, 220, 12)
      break
    }
    case "notes": {
      for (let i = 0; i < 3; i++) {
        const y = 70 + i * 130
        ctx.fillStyle = p.text
        ctx.font = `600 24px ${MONO}`
        ctx.fillText(String(i + 1), 44, y + 12)
        prose(ctx, p, found, rand, {
          x: 84,
          y,
          w: TEX_W - 128,
          rows: 3,
          values: i === 1 ? ["0-1"] : i === 2 ? ["1-2"] : [],
        })
      }
      break
    }
    case "comments": {
      ;[
        { x: 40, y: 40, v: "0-1" },
        { x: 220, y: 180, v: "1-0" },
        { x: 70, y: 320, v: "" },
      ].forEach((bubble) => {
        ctx.fillStyle = p.dark
        ctx.beginPath()
        ctx.arc(bubble.x + 24, bubble.y + 24, 18, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = p.dark
        ctx.lineWidth = 2
        rr(ctx, bubble.x + 56, bubble.y, 330, 104, 14)
        ctx.stroke()
        prose(ctx, p, found, rand, {
          x: bubble.x + 76,
          y: bubble.y + 26,
          w: 290,
          rows: 2,
          values: bubble.v ? [bubble.v] : [],
        })
      })
      break
    }
    case "grid":
      grid(
        ctx,
        p,
        found,
        visible ? ["2-1", "4-3", "5-1"] : ["1-2", "3-4", "6-1"]
      )
      break
    case "hiddenGrid":
      grid(ctx, p, found, ["3-1", "5-4", "1-4"], { row: 3, col: 4 })
      break
    case "strings": {
      let x = 44
      let y = 56
      for (let i = 0; i < 18; i++) {
        const w = 70 + rand() * 120
        if (x + w > TEX_W - 44) {
          x = 44
          y += 64
        }
        if (i % 5 === 2) {
          if (found) {
            ctx.fillStyle = "#ff0000"
            rr(ctx, x, y, w, 40, 20)
            ctx.fill()
          } else {
            ctx.strokeStyle = p.value
            ctx.lineWidth = 2
            rr(ctx, x, y, w, 40, 20)
            ctx.stroke()
          }
        } else {
          ctx.strokeStyle = p.dark
          ctx.lineWidth = 2
          rr(ctx, x, y, w, 40, 20)
          ctx.stroke()
        }
        ctx.fillStyle = i % 5 === 2 && found ? "#ffffff" : p.bar
        rr(ctx, x + 16, y + 15, w - 32, 10, 5)
        ctx.fill()
        x += w + 14
      }
      break
    }
    case "slide": {
      ctx.fillStyle = "#f4f4f5"
      ctx.fillRect(0, 0, TEX_W, TEX_H)
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(40, 50, TEX_W - 80, (TEX_W - 80) * 0.5625)
      value(ctx, LIGHT, found, 80, 100, 300, 26)
      prose(ctx, LIGHT, found, rand, {
        x: 80,
        y: 170,
        w: TEX_W - 260,
        rows: 4,
        lh: 40,
        values: ["2-1"],
      })
      ctx.fillStyle = "#ff0000"
      ctx.globalAlpha = 0.18
      ctx.fillRect(TEX_W - 190, 160, 120, 120)
      ctx.globalAlpha = 1
      break
    }
    case "slideOutline": {
      ctx.setLineDash([10, 8])
      ctx.strokeStyle = p.dark
      ctx.lineWidth = 2
      ctx.strokeRect(44, 44, TEX_W - 88, 70)
      ctx.strokeRect(44, 136, TEX_W - 88, 220)
      ctx.setLineDash([])
      ctx.fillStyle = p.dark
      rr(ctx, 44, TEX_H - 84, 56, 40, 6)
      ctx.fill()
      value(ctx, p, found, 120, TEX_H - 70, 200, 12)
      ctx.fillStyle = p.bar
      rr(ctx, TEX_W - 124, TEX_H - 70, 80, 12, 6)
      ctx.fill()
      break
    }
    case "ocr": {
      ctx.fillStyle = visible ? "#e8e6e1" : "#1e2024"
      ctx.save()
      ctx.translate(TEX_W / 2, TEX_H / 2)
      ctx.rotate(-0.035)
      ctx.fillRect(-TEX_W / 2 + 40, -TEX_H / 2 + 30, TEX_W - 80, TEX_H - 60)
      ctx.restore()
      for (let r = 0; r < 7; r++) {
        let x = 70
        let c = 0
        while (x < TEX_W - 120) {
          const w = 40 + rand() * 70
          const y = 70 + r * 52
          const isValue =
            (r === 1 && c === 2) || (r === 4 && c === 0) || (r === 5 && c === 3)
          ctx.strokeStyle =
            isValue && found ? "#ff0000" : "rgba(163, 160, 167, 0.55)"
          ctx.lineWidth = 2
          ctx.strokeRect(x - 6, y - 8, w + 12, 26)
          if (isValue) value(ctx, p, found, x, y, w, 10)
          else {
            ctx.fillStyle = p.dark
            rr(ctx, x, y, w, 10, 5)
            ctx.fill()
          }
          x += w + 26
          c++
        }
      }
      break
    }
    case "annot": {
      prose(ctx, p, false, rand, {
        x: 44,
        y: 60,
        w: TEX_W - 88,
        rows: 11,
        values: [],
      })
      // The box someone drew, and the text it did not remove.
      value(ctx, p, found, 200, 194, 200, 11)
      ctx.fillStyle = "rgba(0, 0, 0, 0.85)"
      ctx.fillRect(214, 170, 200, 40)
      ctx.setLineDash([8, 6])
      ctx.strokeStyle = "#a3a0a7"
      ctx.lineWidth = 2
      ctx.strokeRect(214, 170, 200, 40)
      ctx.setLineDash([])
      ctx.fillStyle = "#a3a0a7"
      ctx.font = `600 20px ${MONO}`
      ctx.fillText("/Redact", 430, 196)
      break
    }
    case "mail": {
      ctx.fillStyle = p.dark
      ctx.beginPath()
      ctx.arc(76, 76, 30, 0, Math.PI * 2)
      ctx.fill()
      value(ctx, p, found, 126, 56, 200, 14)
      ctx.fillStyle = p.bar
      rr(ctx, 126, 86, 280, 10, 5)
      ctx.fill()
      ctx.fillStyle = p.line
      ctx.fillRect(44, 132, TEX_W - 88, 2)
      prose(ctx, p, found, rand, {
        x: 44,
        y: 170,
        w: TEX_W - 88,
        rows: 7,
        values: ["2-1", "5-0"],
      })
      break
    }
    case "quote": {
      ;[0, 1].forEach((depth) => {
        const x = 50 + depth * 34
        const y = 50 + depth * 200
        ctx.fillStyle = "#ff0000"
        ctx.globalAlpha = 0.6
        ctx.fillRect(x, y, 5, depth ? 170 : 380)
        ctx.globalAlpha = 1
        prose(ctx, p, found, rand, {
          x: x + 26,
          y: y + 14,
          w: TEX_W - x - 80,
          rows: depth ? 4 : 5,
          values: depth ? ["1-1"] : ["0-0", "3-2"],
        })
      })
      break
    }
    case "attachment": {
      ;[0, 1, 2].forEach((i) => {
        const y = 60 + i * 130
        ctx.strokeStyle = p.dark
        ctx.lineWidth = 2
        rr(ctx, 44, y, TEX_W - 88, 100, 12)
        ctx.stroke()
        ctx.fillStyle = i === 0 ? "#ff0000" : p.dark
        ctx.globalAlpha = i === 0 ? 0.8 : 1
        rr(ctx, 66, y + 18, 50, 64, 6)
        ctx.fill()
        ctx.globalAlpha = 1
        if (i < 2) value(ctx, p, found, 140, y + 34, 260, 14)
        else {
          ctx.fillStyle = p.bar
          rr(ctx, 140, y + 34, 220, 14, 7)
          ctx.fill()
        }
        ctx.fillStyle = p.bar
        rr(ctx, 140, y + 62, 90, 10, 5)
        ctx.fill()
      })
      break
    }
    case "photo":
      photo(ctx, false)
      break
    case "faces": {
      photo(ctx, true)
      ;[
        [150, 140, 100, 104],
        [430, 312, 120, 42],
        [168, 300, 60, 40],
      ].forEach(([x, y, w, h]) => {
        ctx.setLineDash(found ? [] : [8, 6])
        ctx.strokeStyle = "#ff0000"
        ctx.lineWidth = 3
        ctx.strokeRect(x, y, w, h)
        if (found) {
          ctx.fillStyle = "rgba(255, 0, 0, 0.35)"
          ctx.fillRect(x, y, w, h)
        }
      })
      ctx.setLineDash([])
      break
    }
    case "code":
      code(ctx, p, found, layer.text ?? [])
      break
  }
}

// ── The scene ───────────────────────────────────────────────────────────

type Controller = { show: (index: number) => void }

export function FormatAnatomyScene({
  index,
  className,
  onFail,
}: {
  index: number
  className?: string
  onFail?: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  const controller = useRef<Controller | null>(null)
  const wanted = useRef(index)
  const [shown, setShown] = useState<number | null>(null)

  useEffect(() => {
    wanted.current = index
    controller.current?.show(index)
  }, [index])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let disposed = false
    let cleanup = () => {}

    void (async () => {
      let THREE: typeof import("three")
      let renderer: import("three").WebGLRenderer
      try {
        THREE = await import("three")
        if (disposed) return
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
      container.prepend(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
      const lookAt = new THREE.Vector3(0, 0.1, 0)

      const rig = new THREE.Group()
      scene.add(rig)

      const plate = new THREE.PlaneGeometry(PLATE_W, PLATE_H)
      const plateEdges = new THREE.EdgesGeometry(plate)

      // The scan: a red sheet that passes down through the stack.
      const scanMaterial = new THREE.MeshBasicMaterial({
        color: "#ff0000",
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const scanGeometry = new THREE.PlaneGeometry(
        PLATE_W * 1.22,
        PLATE_H * 1.22
      )
      const scan = new THREE.Mesh(scanGeometry, scanMaterial)
      scan.rotation.x = -Math.PI / 2
      const scanEdgeGeometry = new THREE.EdgesGeometry(scanGeometry)
      const scanEdgeMaterial = new THREE.LineBasicMaterial({
        color: "#ff3030",
        transparent: true,
        opacity: 0,
      })
      const scanEdge = new THREE.LineSegments(
        scanEdgeGeometry,
        scanEdgeMaterial
      )
      scanEdge.rotation.x = -Math.PI / 2
      const scanGroup = new THREE.Group()
      scanGroup.add(scan, scanEdge)
      rig.add(scanGroup)

      // A floor glow under the stack.
      const glowCanvas = document.createElement("canvas")
      glowCanvas.width = glowCanvas.height = 128
      const g = glowCanvas.getContext("2d")!
      const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, "rgba(255,0,0,0.55)")
      gradient.addColorStop(1, "rgba(255,0,0,0)")
      g.fillStyle = gradient
      g.fillRect(0, 0, 128, 128)
      const glowTexture = new THREE.CanvasTexture(glowCanvas)
      const glowGeometry = new THREE.PlaneGeometry(PLATE_W * 2.4, PLATE_H * 2.4)
      const glowMaterial = new THREE.MeshBasicMaterial({
        map: glowTexture,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const glow = new THREE.Mesh(glowGeometry, glowMaterial)
      glow.rotation.x = -Math.PI / 2
      rig.add(glow)

      type Built = {
        group: import("three").Group
        mesh: import("three").Mesh
        material: import("three").MeshBasicMaterial
        edgeMaterial: import("three").LineBasicMaterial
        texture: import("three").CanvasTexture
        ctx: CanvasRenderingContext2D
        layer: Layer
        found: boolean
        foundAt: number
      }

      let layers: Built[] = []
      let rails: import("three").LineSegments | null = null
      let current = -1
      let pending = -1
      let phase: "idle" | "out" | "in" | "scan" | "hold" = "idle"
      let phaseStart = 0
      let clock = 0
      const anchor = new THREE.Vector3()

      const spreadOf = (i: number, n: number) => ((n - 1) / 2 - i) * GAP

      const dropLayers = () => {
        layers.forEach((l) => {
          rig.remove(l.group)
          l.texture.dispose()
          l.material.dispose()
          l.edgeMaterial.dispose()
        })
        layers = []
        if (rails) {
          rig.remove(rails)
          rails.geometry.dispose()
          ;(rails.material as import("three").Material).dispose()
          rails = null
        }
      }

      const build = (formatIndex: number) => {
        dropLayers()
        const format = FORMAT_ANATOMY[formatIndex]
        const n = format.layers.length
        format.layers.forEach((layer, i) => {
          const canvas = document.createElement("canvas")
          canvas.width = TEX_W
          canvas.height = TEX_H
          const ctx = canvas.getContext("2d")!
          drawLayer(ctx, layer, i === 0, false, formatIndex * 31 + i * 7 + 3)
          const texture = new THREE.CanvasTexture(canvas)
          texture.colorSpace = THREE.SRGBColorSpace
          texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
          const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
          const mesh = new THREE.Mesh(plate, material)
          mesh.rotation.x = -Math.PI / 2
          const edgeMaterial = new THREE.LineBasicMaterial({
            color: i === 0 ? "#ffffff" : "#6b7079",
            transparent: true,
            opacity: 0,
          })
          const edges = new THREE.LineSegments(plateEdges, edgeMaterial)
          edges.rotation.x = -Math.PI / 2
          const group = new THREE.Group()
          group.add(mesh, edges)
          // Draw the top of the stack last, so it reads as in front.
          group.renderOrder = n - i
          rig.add(group)
          layers.push({
            group,
            mesh,
            material,
            edgeMaterial,
            texture,
            ctx,
            layer,
            found: false,
            foundAt: 0,
          })
        })

        // Dashed rails down the four corners: an exploded-view drawing.
        const top = spreadOf(0, n)
        const bottom = spreadOf(n - 1, n)
        const points: number[] = []
        for (const [x, z] of [
          [-PLATE_W / 2, -PLATE_H / 2],
          [PLATE_W / 2, -PLATE_H / 2],
          [-PLATE_W / 2, PLATE_H / 2],
          [PLATE_W / 2, PLATE_H / 2],
        ]) {
          points.push(x, top, z, x, bottom, z)
        }
        const railGeometry = new THREE.BufferGeometry()
        railGeometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(points, 3)
        )
        rails = new THREE.LineSegments(
          railGeometry,
          new THREE.LineDashedMaterial({
            color: "#a3a0a7",
            dashSize: 0.05,
            gapSize: 0.06,
            transparent: true,
            opacity: 0,
          })
        )
        rails.computeLineDistances()
        rig.add(rails)

        glow.position.y = bottom - 0.25
        current = formatIndex
        setShown(formatIndex)
      }

      const markFound = (l: Built, i: number) => {
        l.found = true
        l.foundAt = clock
        drawLayer(l.ctx, l.layer, i === 0, true, current * 31 + i * 7 + 3)
        l.texture.needsUpdate = true
      }

      const show = (formatIndex: number) => {
        if (formatIndex === current && phase !== "out") return
        pending = formatIndex
        if (reducedMotion || layers.length === 0) {
          build(formatIndex)
          if (reducedMotion) {
            layers.forEach((l, i) => markFound(l, i))
            phase = "hold"
          } else {
            phase = "in"
          }
          phaseStart = clock
          return
        }
        if (phase !== "out") {
          phase = "out"
          phaseStart = clock
        }
      }
      controller.current = { show }

      // ── Sizing and pointer ────────────────────────────────────────
      let width = 1
      let height = 1
      const resize = () => {
        width = container.clientWidth
        height = container.clientHeight
        if (!width || !height) return
        renderer.setSize(width, height, false)
        renderer.domElement.style.width = `${width}px`
        renderer.domElement.style.height = `${height}px`
        camera.aspect = width / height
        const distance =
          camera.aspect < 1.1 ? 10.5 * (1.1 / camera.aspect) ** 1.5 : 10.5
        camera.position
          .set(0.62, 0.4, 0.64)
          .normalize()
          .multiplyScalar(distance)
        camera.lookAt(lookAt)
        camera.updateProjectionMatrix()
        // Leave room on the right for the labels.
        rig.position.x = camera.aspect > 1.2 ? -0.55 : -0.85
        rig.position.z = camera.aspect > 1.2 ? 0.35 : 0.6
      }
      const resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(container)
      resize()

      const pointer = { x: 0, y: 0 }
      const tilt = { x: 0, y: 0 }
      const onPointer = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect()
        pointer.x = clamp01((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = clamp01((event.clientY - rect.top) / rect.height) * 2 - 1
      }
      if (!reducedMotion) window.addEventListener("pointermove", onPointer)

      // ── Frame ─────────────────────────────────────────────────────
      const frame = (dt: number) => {
        clock += dt
        const n = layers.length
        const t = clock - phaseStart

        let spread = 1
        let alpha = 1
        if (phase === "out") {
          spread = 1 - easeOut(t / 0.4)
          alpha = 1 - clamp01(t / 0.35)
          if (t >= 0.42) {
            build(pending)
            phase = "in"
            phaseStart = clock
          }
        }

        layers.forEach((l, i) => {
          let s = spread
          let a = alpha
          if (phase === "in") {
            const p = (t - i * 0.09) / 0.75
            s = easeOut(p)
            a = clamp01(p * 1.6)
          }
          l.group.position.y = spreadOf(i, layers.length) * s
          l.material.opacity = a * (i === 0 ? 1 : 0.94)
          const flash = l.found ? Math.max(0, 1 - (clock - l.foundAt) / 0.6) : 0
          l.edgeMaterial.opacity =
            a * (i === 0 ? 0.35 : l.found ? 0.6 + flash * 0.4 : 0.45)
          if (l.found && i > 0) l.edgeMaterial.color.set("#ff2020")
        })
        if (rails) {
          ;(rails.material as import("three").LineDashedMaterial).opacity =
            0.4 * (phase === "in" ? clamp01((t - 0.4) / 0.5) : alpha)
          rails.scale.y = phase === "in" ? easeOut(t / 0.9) : spread
        }

        if (phase === "in" && t > 0.75 + n * 0.09) {
          phase = "scan"
          phaseStart = clock
        }

        // The scan passes from above the stack to below it.
        if (phase === "scan" && n > 0) {
          const top = spreadOf(0, n) + 0.45
          const bottom = spreadOf(n - 1, n) - 0.45
          const duration = 0.5 + n * 0.32
          const p = clamp01(t / duration)
          const y = top + (bottom - top) * p
          scanGroup.position.y = y
          const fade = Math.min(1, p * 8) * Math.min(1, (1 - p) * 8)
          scanMaterial.opacity = 0.14 * fade
          scanEdgeMaterial.opacity = 0.95 * fade
          layers.forEach((l, i) => {
            if (!l.found && y <= l.group.position.y) markFound(l, i)
          })
          if (p >= 1) {
            phase = "hold"
            phaseStart = clock
          }
        } else {
          scanMaterial.opacity = 0
          scanEdgeMaterial.opacity = 0
        }

        // Sway, and lean towards the pointer.
        tilt.x += (pointer.y * 0.08 - tilt.x) * Math.min(1, dt * 3)
        tilt.y += (pointer.x * 0.22 - tilt.y) * Math.min(1, dt * 3)
        rig.rotation.x = tilt.x
        rig.rotation.y =
          (reducedMotion ? 0 : Math.sin(clock * 0.3) * 0.16) + tilt.y
        rig.position.y = reducedMotion ? 0 : Math.sin(clock * 0.7) * 0.05

        renderer.render(scene, camera)

        // Pin each label to its layer's right-hand corner.
        const labels = labelsRef.current?.children
        if (labels) {
          layers.forEach((l, i) => {
            const el = labels[i] as HTMLElement | undefined
            if (!el) return
            anchor.set(PLATE_W / 2, 0, -PLATE_H / 2)
            l.group.localToWorld(anchor)
            anchor.project(camera)
            const x = (anchor.x * 0.5 + 0.5) * width
            const y = (-anchor.y * 0.5 + 0.5) * height
            el.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y - 12)}px)`
            el.style.opacity = String(l.material.opacity)
            if (l.found && i > 0) el.dataset.found = ""
            else delete el.dataset.found
          })
        }
      }

      // ── Loop ──────────────────────────────────────────────────────
      let raf = 0
      let visible = true
      let last = performance.now()
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000)
        last = now
        frame(dt)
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

      show(wanted.current)
      frame(0)
      start()

      cleanup = () => {
        stop()
        controller.current = null
        intersection.disconnect()
        resizeObserver.disconnect()
        document.removeEventListener("visibilitychange", onVisibility)
        window.removeEventListener("pointermove", onPointer)
        dropLayers()
        ;[
          plate,
          plateEdges,
          scanGeometry,
          scanEdgeGeometry,
          scanMaterial,
          scanEdgeMaterial,
          glowGeometry,
          glowMaterial,
          glowTexture,
        ].forEach((d) => d.dispose())
        renderer.dispose()
        renderer.domElement.remove()
      }
      if (disposed) cleanup()
    })()

    return () => {
      disposed = true
      cleanup()
    }
    // The failure callback is read once, when the scene starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const format = shown === null ? null : FORMAT_ANATOMY[shown]

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-hidden", className)}
    >
      <div ref={labelsRef} className="pointer-events-none absolute inset-0">
        {format?.layers.map((layer, i) => (
          <div
            key={`${format.id}-${i}`}
            className="anatomy-label absolute top-0 left-0 flex items-center gap-2 opacity-0 will-change-transform"
          >
            <span className="anatomy-dot size-1.5 shrink-0 rounded-full bg-text-muted" />
            <span className="flex max-w-[6.5rem] flex-col leading-tight sm:max-w-none sm:whitespace-nowrap">
              <span className="text-[11px] font-medium text-white sm:text-[12px]">
                {layer.label}
              </span>
              <span className="hidden font-mono text-[10px] text-text-muted sm:block">
                {layer.address}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
