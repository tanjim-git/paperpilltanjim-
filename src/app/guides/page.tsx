import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar, BrandMark } from "@/components/Navbar";
import { GuidesIndexClient } from "@/components/GuidesIndexClient";
import { APP_NAME } from "@/lib/config";
import { STYLE_LIST } from "@/lib/styles";

export const metadata: Metadata = {
  title: `Supported Citation Styles & Venue Guides | ${APP_NAME}`,
  description: `Browse all ${STYLE_LIST.length} supported citation styles and conference/journal venue presets in ${APP_NAME}, including APA 7th, MLA 9th, IEEE, Chicago, Bluebook, OSCOLA, ACS, AMA, NeurIPS, ACM, ACL, and Nature.`,
};

export default function GuidesPage() {
  return (
    <div className="min-h-screen bg-[#f5f5f3] dark:bg-[#111610]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>

        <header className="mt-5 mb-8">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            Reference Index
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {STYLE_LIST.length} Citation Styles &amp; Venue Presets
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
            Filter by discipline or search any academic format. Open any guide directly in the split-screen workspace to audit and export your manuscript for free.
          </p>
        </header>

        <GuidesIndexClient />
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#182016]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6">
          <BrandMark compact />
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-slate-100">
              Privacy
            </Link>
            <Link href="/studio" className="hover:text-slate-900 dark:hover:text-slate-100">
              Upload Studio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
