import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Globe2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Navbar, BrandMark } from "@/components/Navbar";
import { APP_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: `Privacy & Local Data Flow | ${APP_NAME}`,
  description: `How ${APP_NAME} handles manuscripts locally in your browser, what Verify DOIs sends to Crossref and DataCite, and why your drafts are never used for model training.`,
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f5f5f3] dark:bg-[#111610]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>

        <header className="mt-5 border-b border-slate-200 pb-8 dark:border-slate-800">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Local-first architecture
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Privacy &amp; Data Handling
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
            {APP_NAME} is designed so unpublished research drafts stay inside your browser by default. This page spells out exactly what runs locally, what optional actions contact an external service, and what is never stored.
          </p>
        </header>

        <div className="mt-10 space-y-8">
          {/* Stays local */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#182016]">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Database className="h-4.5 w-4.5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                What stays 100% local in your browser
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              {[
                "File parsing for .docx (via mammoth and JSZip), .pdf (via local pdfjs-dist worker), .tex, .bib, and .ris.",
                "Default 3-layer rule audit covering formatting, cross-references, acronyms, statistical notation, and venue budgets.",
                "Inline manuscript edits in the Formatted Preview and all Accept / Reject decisions.",
                "All 7 document exports: clean .docx, tracked changes .docx, audit .pdf, audit .md, .tex, .bib, and .ris.",
                "Active workspace state (localStorage) and multi-draft snapshot history (IndexedDB). Clear your browser site data to erase them immediately.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Optional network actions table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#182016]">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Globe2 className="h-4.5 w-4.5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Optional actions that make a network request
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Action</th>
                    <th className="py-2.5 pr-4 font-semibold">Destination</th>
                    <th className="py-2.5 pr-4 font-semibold">Data sent</th>
                    <th className="py-2.5 font-semibold">Default</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      Verify DOIs
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      api.crossref.org &amp; api.datacite.org
                    </td>
                    <td className="py-3 pr-4">
                      Only reference DOIs, titles, first author surname, and publication year. Never your manuscript body text.
                    </td>
                    <td className="py-3 font-mono text-xs text-slate-500">Manual click</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      Check updated rules
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      /api/rules/check + HEAD ping
                    </td>
                    <td className="py-3 pr-4">
                      Selected style guide ID only (e.g. <code className="font-mono">apa7</code>). Zero document content.
                    </td>
                    <td className="py-3 font-mono text-xs text-slate-500">Manual click</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      Upload template .docx
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      /api/template (this server)
                    </td>
                    <td className="py-3 pr-4">
                      Only the template <code className="font-mono">.docx</code> XML styles in memory to read margins, fonts, and spacing. Not saved to disk.
                    </td>
                    <td className="py-3 font-mono text-xs text-slate-500">Manual upload</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      Run deep prose check
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      Configured LLM API (.env.local)
                    </td>
                    <td className="py-3 pr-4">
                      Abstract and body paragraph text with locked terms list. Runs only if you explicitly opt in and configure your own server API key.
                    </td>
                    <td className="py-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Off by default
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Guarantees */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#182016]">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Lock className="h-4.5 w-4.5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Zero tracking, zero training retention
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {APP_NAME} includes no user accounts, no advertising scripts, no third-party analytics cookies, and no database storing submitted papers. Self-hosters can inspect every API route directly in the repository before running it inside a university lab or private network.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                Open Upload Studio
              </Link>
              <Link
                href="/guides"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Browse 38 Style Guides
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#182016]">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6">
          <BrandMark compact />
          <span>Local-first academic formatting. No paywall, no accounts.</span>
        </div>
      </footer>
    </div>
  );
}
