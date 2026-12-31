import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FileDown,
  FileSearch2,
  Layers,
  Lock,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { Navbar, BrandMark } from "@/components/Navbar";
import { InteractiveBeforeAfter } from "@/components/InteractiveBeforeAfter";
import { APP_NAME } from "@/lib/config";
import { CORE_STYLE_LIST, FEATURED_STYLE_LIST, VENUE_LIST } from "@/lib/styles";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f5f5f3] dark:bg-[#111610]">
      <Navbar />

      {/* HERO */}
      <section className="academic-grid relative overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-slate-100/70 to-transparent dark:from-slate-900/60 dark:to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:pb-20 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-xs dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300">
              <span>Free Research Paper Formatter &amp; Style Auditor</span>
              <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
              <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                No Paywall
              </span>
            </div>

            <h1 className="text-balance text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Format messy drafts into submission-ready papers.{" "}
              <span className="text-indigo-700 dark:text-indigo-400">100% free.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Upload any <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[14px] text-slate-800 dark:bg-slate-800 dark:text-indigo-300">.docx</code>,{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[14px] text-slate-800 dark:bg-slate-800 dark:text-indigo-300">.pdf</code>, or{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[14px] text-slate-800 dark:bg-slate-800 dark:text-indigo-300">.tex</code> draft.
              Check margins, headings, citations, DOIs, and required sections in seconds. Fix issues side by side and download clean Word or LaTeX files with no account required.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <UploadCloud className="h-4 w-4" />
                Upload a Draft
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/workspace?sample=apa-imrad"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800"
              >
                <FileSearch2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Open Sample Paper
              </Link>
            </div>

            {/* Supported style badges */}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
              {FEATURED_STYLE_LIST.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[11px] font-medium text-slate-700 shadow-2xs dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  {s.shortName}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                + {CORE_STYLE_LIST.length - FEATURED_STYLE_LIST.length} more styles &amp; {VENUE_LIST.length} venues
              </span>
            </div>
          </div>

          {/* Interactive Before / After Live Preview */}
          <div className="mx-auto mt-12 max-w-6xl">
            <InteractiveBeforeAfter />
          </div>
        </div>
      </section>

      {/* 3-STEP WORKFLOW */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="mb-10 max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            How it works
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            From rough draft to submission file in three steps
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: UploadCloud,
              title: "Upload draft and pick style rules",
              desc: "Drop a .docx, .pdf, or .tex file, or paste your text directly. Pick APA 7th, MLA 9th, IEEE, Chicago, Harvard, Vancouver, or upload your department's .docx template.",
            },
            {
              step: "02",
              icon: Layers,
              title: "Review the 3-layer compliance check",
              desc: "Get a 0 to 100% score grouped by severity across page formatting, 1-to-1 citation and Crossref verification, and required section structure.",
            },
            {
              step: "03",
              icon: FileDown,
              title: "Accept fixes and export clean files",
              desc: "Toggle individual edits or apply all safe fixes at once, switch citation styles with one click, and download native Word, PDF/Markdown reports, or LaTeX.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500/40"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <item.icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                  STEP {item.step}
                </span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3-LAYER DIAGNOSTIC ENGINE */}
      <section className="border-y border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-[#182016]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                Structured document parser
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                Three check layers, all unlocked
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                PaperPill parses uploads into a structured JSON tree before rebuilding Word XML programmatically. Your citations, figures, and domain terminology stay intact.
              </p>
            </div>
            <Link
              href="/workspace?sample=apa-imrad"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              Inspect sample AST JSON
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {[
              {
                badge: "LAYER 1",
                code: "DET-FMT",
                title: "Formatting Rules",
                checks: [
                  "Page margins, paper size, and column count",
                  "Font family, size, and line spacing",
                  "Running heads (50-char limit) and page numbers",
                  "Heading hierarchy (H1 to H5) and hanging indents",
                  "Table and figure caption placement",
                ],
              },
              {
                badge: "LAYER 2",
                code: "CIT-XREF",
                title: "Citation & Reference Checks",
                checks: [
                  "1-to-1 in-text vs. bibliography cross-check",
                  "Orphaned citations and uncited reference entries",
                  "Missing DOI lookup via Crossref API stub",
                  "One-click conversion (for example APA to IEEE)",
                  "Never invents missing references",
                ],
              },
              {
                badge: "LAYER 3",
                code: "RES-STR",
                title: "Structure & Academic Register",
                checks: [
                  "Required sections for IMRaD, reviews, and theses",
                  "Abstract word count checks",
                  "Flags informal or conversational phrasing",
                  "Keeps technical terms and p-values locked",
                  "Custom university template rule extraction",
                ],
              },
            ].map((layer) => (
              <div
                key={layer.badge}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/50 p-6 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 ring-1 ring-slate-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                    {layer.badge}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                    {layer.code}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {layer.title}
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                  {layer.checks.map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CITATION SAFETY & PRIVACY GUARANTEE */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-[#404e3b] p-8 text-white shadow-lg dark:border-slate-800 dark:bg-[#1c251a] sm:p-12">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Privacy &amp; Citation Integrity
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Your drafts stay private. Your citations stay exact.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                {APP_NAME} never trains models on your manuscripts. Parsing and document exports run directly in your browser workspace using open-source libraries, and final{" "}
                <code className="font-mono text-indigo-300">.docx</code> files are built programmatically with native Word styles.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                >
                  Open Upload Studio
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
              {[
                {
                  icon: ShieldCheck,
                  title: "No Model Training",
                  text: "Zero retention for training. Drafts live in your local browser storage.",
                },
                {
                  icon: Lock,
                  title: "Locked Citations",
                  text: "Author names, years, DOIs, and statistical values are left untouched.",
                },
                {
                  icon: BookOpenCheck,
                  title: "Crossref Ready",
                  text: "Verify every reference entry and DOI before you submit.",
                },
                {
                  icon: FileDown,
                  title: "Free Exports",
                  text: "Clean .docx, tracked changes .docx, PDF/Markdown report, and LaTeX.",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                >
                  <card.icon className="mb-2 h-4 w-4 text-emerald-400" />
                  <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{card.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#182016]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark compact />
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span>Free Research Paper Formatter &amp; Style Auditor</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/studio" className="hover:text-slate-900 dark:hover:text-slate-100">
              Upload Studio
            </Link>
            <Link href="/guides" className="hover:text-slate-900 dark:hover:text-slate-100">
              Style Guides
            </Link>
            <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-slate-100">
              Privacy
            </Link>
            <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              ENABLE_PAYWALL = false
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
