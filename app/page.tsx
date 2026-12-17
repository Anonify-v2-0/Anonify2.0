import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  Clock3,
  EyeOff,
  KeyRound,
  ScrollText,
  ShieldCheck,
} from "lucide-react"

import { Brand } from "@/components/layout/brand"
import { Footer } from "@/components/layout/footer"
import { UploadPanel } from "@/components/upload/upload-panel"
import { FormatAnatomy } from "@/components/landing/format-anatomy"
import { HeroVisual } from "@/components/landing/hero-visual"
import { OverlayVsRemoved } from "@/components/landing/overlay-vs-removed"
import { Pipeline } from "@/components/landing/pipeline"
import { Reveal } from "@/components/landing/reveal"
import { FORMAT_LIST } from "@/lib/documents/formats"

import redactedPage from "@/public/landing/redacted-page.webp"
import sealedCube from "@/public/landing/sealed-cube.webp"

/**
 * The landing page: the pitch. Every claim on it is one the About page backs
 * with the mechanism and the file that implements it, and the numbers are
 * either read from the code (the format count) or are properties of the code
 * (one key per document, an export that fails on a survivor) — never a
 * compliance claim or a benchmark score out of context.
 */

const STATS = [
  {
    value: String(FORMAT_LIST.length),
    label: "formats, from PDF to MBOX",
  },
  { value: "0", label: "values may survive an export — or it fails" },
  { value: "AES-256", label: "GCM, with a key for every document" },
  { value: "100%", label: "open source, Apache-2.0" },
]

const OWNERSHIP = [
  {
    icon: KeyRound,
    title: "A key per document",
    body: "Every file and artifact is encrypted at rest with its own AES-256-GCM key.",
  },
  {
    icon: Clock3,
    title: "Temporary by default",
    body: "Documents expire on a timer you choose, and everything they produced is purged with them.",
  },
  {
    icon: EyeOff,
    title: "Logs without content",
    body: "Logs carry ids and stages — never document text, prompts or keys.",
  },
  {
    icon: ScrollText,
    title: "A report with every export",
    body: "What was removed, by category and count, and both checksums. Counts, never content.",
  },
]

export default function Page() {
  return (
    <div className="landing relative flex min-h-svh flex-col overflow-x-clip">
      <div
        aria-hidden
        className="landing-backdrop pointer-events-none absolute inset-x-0 top-0 h-[1100px]"
      />

      <header className="relative z-10 flex h-16 items-center justify-between border-b border-border px-6 lg:h-20 lg:px-10">
        <Brand />
        <nav className="flex items-center gap-5">
          <Link
            href="/documents"
            className="text-xs text-text-secondary transition-colors hover:text-white"
          >
            Your documents
          </Link>
          <Link
            href="/about"
            className="text-xs text-text-secondary transition-colors hover:text-white"
          >
            About
          </Link>
          <span className="hidden items-center gap-2 text-xs text-text-muted sm:flex">
            <ShieldCheck className="size-4 text-primary" />
            Temporary by default
          </span>
        </nav>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 lg:px-10">
        {/* ── Hero ─────────────────────────────────────────────────── */}
        <section className="grid gap-8 pt-8 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-12 lg:pb-24">
          <HeroVisual className="h-[360px] sm:h-[440px] lg:sticky lg:top-8 lg:order-2 lg:h-[640px] lg:self-start" />

          <div className="flex flex-col gap-6 lg:order-1">
            <p className="label-micro hero-in flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              AI-powered redaction
            </p>
            <h1 className="hero-in text-4xl leading-[1.05] font-bold tracking-tight text-white [animation-delay:80ms] sm:text-5xl lg:text-[3.5rem]">
              Redact sensitive data
              <span className="block text-primary">without the drama</span>
            </h1>
            <p className="hero-in max-w-lg text-base leading-relaxed text-text-secondary [animation-delay:160ms]">
              Drop a document. Anonify extracts its structure, proposes the
              sensitive parts, and lets you review every one before it writes a
              new file. The original is never modified.
            </p>
            <div
              id="upload"
              className="hero-in mt-2 scroll-mt-24 [animation-delay:240ms]"
            >
              <UploadPanel />
            </div>
          </div>
        </section>

        {/* ── Stats ────────────────────────────────────────────────── */}
        <Reveal
          as="section"
          aria-label="At a glance"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border bg-border lg:grid-cols-4"
        >
          {STATS.map((stat) => (
            <div key={stat.label} className="bg-card/90 p-6 backdrop-blur-sm">
              <p className="text-3xl font-bold tracking-tight text-white lg:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
                {stat.label}
              </p>
            </div>
          ))}
        </Reveal>

        {/* ── How it works ─────────────────────────────────────────── */}
        <section className="flex flex-col gap-10 py-24 lg:py-32">
          <Reveal className="flex max-w-2xl flex-col gap-4">
            <p className="label-micro">How it works</p>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
              AI proposes. <span className="text-primary">You decide.</span> The
              export proves it.
            </h2>
            <p className="text-base leading-relaxed text-text-secondary">
              Four stages, and only one of them involves a model — the one whose
              output is a suggestion, never a change to the file.
            </p>
          </Reveal>
          <Pipeline />
        </section>

        {/* ── Removed, not covered ─────────────────────────────────── */}
        <section className="flex flex-col gap-10 pb-24 lg:pb-32">
          <Reveal className="flex max-w-2xl flex-col gap-4">
            <p className="label-micro">Removed, not covered</p>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
              Most redaction is a box on top.{" "}
              <span className="text-primary">Anonify takes the text out.</span>
            </h2>
            <p className="text-base leading-relaxed text-text-secondary">
              A black box drawn over a value is a second layer — the value is
              still in the file underneath. Anonify writes a new file without
              it, then re-reads that file to prove it is gone.
            </p>
          </Reveal>
          <Reveal delay={100}>
            <OverlayVsRemoved />
          </Reveal>
        </section>

        {/* ── What it reads ───────────────────────────────────────── */}
        <section className="flex flex-col gap-10 pb-24 lg:pb-32">
          <Reveal className="flex max-w-2xl flex-col gap-4">
            <p className="label-micro">What it reads</p>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
              Every place a value can hide.
            </h2>
            <p className="text-base leading-relaxed text-text-secondary">
              A file is more than the page you see. Each format, taken apart —
              and every layer swept on export.
            </p>
          </Reveal>
          <Reveal delay={100}>
            <FormatAnatomy />
          </Reveal>
        </section>

        {/* ── Yours to run ─────────────────────────────────────────── */}
        <section className="grid gap-10 pb-24 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14 lg:pb-32">
          <Reveal className="relative aspect-[16/10] overflow-hidden rounded-[14px] border border-border">
            <Image
              src={sealedCube}
              alt="A sealed charcoal box with a red slot, a blank white page coming out of it"
              fill
              sizes="(min-width: 1024px) 600px, 100vw"
              placeholder="blur"
              className="object-cover object-right"
            />
          </Reveal>
          <div className="flex flex-col gap-8">
            <Reveal className="flex flex-col gap-4">
              <p className="label-micro">Yours to run</p>
              <h2 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
                Your documents never leave infrastructure you chose.
              </h2>
              <p className="text-base leading-relaxed text-text-secondary">
                Anonify is software you clone and run — no accounts, no vendor,
                nothing phoning home. Point it at the model provider you already
                trust, or one running on your own hardware.
              </p>
            </Reveal>
            <ul className="grid gap-px overflow-hidden rounded-[10px] border border-border bg-border sm:grid-cols-2">
              {OWNERSHIP.map((item, i) => (
                <Reveal
                  as="li"
                  key={item.title}
                  delay={i * 80}
                  className="bg-card p-5"
                >
                  <item.icon aria-hidden className="size-4 text-primary" />
                  <h3 className="mt-3 text-sm font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                    {item.body}
                  </p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Close ────────────────────────────────────────────────── */}
        <Reveal
          as="section"
          className="cta-panel relative mb-24 flex flex-col items-start gap-6 overflow-hidden rounded-[14px] border border-red-border/60 bg-card p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between"
        >
          <Image
            src={redactedPage}
            alt=""
            fill
            sizes="(min-width: 1152px) 1152px, 100vw"
            placeholder="blur"
            className="object-cover object-[30%_50%] opacity-40"
          />
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-r from-card via-card/85 to-card/30"
          />
          <div className="relative flex max-w-xl flex-col gap-3">
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
              See what your document is hiding.
            </h2>
            <p className="text-base leading-relaxed text-text-secondary">
              Upload one and review what Anonify finds. Nothing is removed until
              you accept it, and the original is never touched.
            </p>
          </div>
          <div className="relative flex shrink-0 flex-wrap gap-3">
            <a
              href="#upload"
              className="btn-pill inline-flex h-11 items-center gap-2 text-sm font-medium"
            >
              Redact a document
              <ArrowRight className="size-4" />
            </a>
            <Link
              href="/about"
              className="inline-flex h-11 items-center rounded-full border border-border-strong px-6 text-sm text-text-secondary transition-colors duration-200 hover:border-white hover:text-white"
            >
              How it works
            </Link>
          </div>
        </Reveal>
      </main>

      <Footer className="relative z-10" />
    </div>
  )
}
