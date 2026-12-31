"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  Lock,
} from "lucide-react";
import { FEATURED_STYLE_LIST } from "@/lib/styles";
import { StyleId } from "@/lib/types";
import { cn } from "@/lib/utils";

export function InteractiveBeforeAfter() {
  const [selectedStyle, setSelectedStyle] = useState<Exclude<StyleId, "custom">>("apa7");
  const [view, setView] = useState<"split" | "before" | "after">("split");
  const spec = FEATURED_STYLE_LIST.find((s) => s.id === selectedStyle) ?? FEATURED_STYLE_LIST[0];

  const isTwoCol = spec.id === "ieee";
  const formattedCite =
    spec.citationFormat === "numeric-bracket"
      ? "[1]"
      : spec.citationFormat === "numeric-superscript"
        ? "¹"
        : spec.citationFormat === "author-page"
          ? "(Lewis 9461)"
          : "(Lewis et al., 2020)";

  const formattedRef =
    spec.id === "ieee"
      ? `[1] P. Lewis et al., "Retrieval-augmented generation for knowledge-intensive NLP tasks," Proc. NeurIPS, vol. 33, pp. 9459–9474, 2020, doi: 10.48550/arXiv.2005.11401.`
      : spec.id === "mla9"
        ? `Lewis, Patrick, et al. "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks." Advances in Neural Information Processing Systems, vol. 33, 2020, pp. 9459–9474.`
        : spec.id === "vancouver"
          ? `1. Lewis P, Perez E, Piktus A, et al. Retrieval-augmented generation for knowledge-intensive NLP tasks. Adv Neural Inf Process Syst. 2020;33:9459–9474. doi:10.48550/arXiv.2005.11401`
          : spec.id === "harvard"
            ? `Lewis, P. et al. (2020) 'Retrieval-augmented generation for knowledge-intensive NLP tasks', Advances in Neural Information Processing Systems, 33, pp. 9459–9474.`
            : spec.id === "chicago17"
              ? `Lewis, Patrick, Ethan Perez, Aleksandra Piktus, et al. 2020. "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks." Advances in Neural Information Processing Systems 33: 9459–9474.`
              : `Lewis, P., Perez, E., Piktus, A., et al. (2020). Retrieval-augmented generation for knowledge-intensive NLP tasks. Advances in Neural Information Processing Systems, 33, 9459–9474. https://doi.org/10.48550/arXiv.2005.11401`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <span className="ml-2 font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300">
            clinical_arav_draft_v3.docx
          </span>
          <span className="hidden rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 sm:inline-block">
            AST → {spec.badge}
          </span>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
            {(["before", "split", "after"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setView(m)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition",
                  view === m
                    ? "bg-slate-900 text-white shadow-xs dark:bg-indigo-500 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Style Switcher Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-white px-4 py-2 dark:border-slate-800 dark:bg-[#1b2419]">
        <span className="mr-1 shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Target style:
        </span>
        {FEATURED_STYLE_LIST.map((s) => (
          <button
            key={s.id}
            onClick={() => setSelectedStyle(s.id as Exclude<StyleId, "custom">)}
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition",
              selectedStyle === s.id
                ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            )}
          >
            {s.shortName}
          </button>
        ))}
      </div>

      {/* Split Preview Body */}
      <div
        className={cn(
          "grid divide-y divide-slate-200 dark:divide-slate-800 lg:divide-x lg:divide-y-0",
          view === "split" ? "lg:grid-cols-2" : "grid-cols-1"
        )}
      >
        {/* Left: Unformatted Original */}
        {view !== "after" && (
          <div className="bg-slate-50/70 p-5 dark:bg-[#141b13] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Original Unformatted Draft
                </span>
              </div>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                Score: 41%
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 text-[13px] leading-relaxed text-slate-700 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <div className="mb-3 flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30">
                  Calibri 11pt (violation)
                </span>
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                  0.75&quot; margins
                </span>
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                  No running head
                </span>
              </div>

              <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. introduction
              </h4>
              <p className="mb-3">
                Recent clinical pilots show that generative language models speed up
                drafting time, and{" "}
                <mark className="rounded bg-amber-100 px-1 text-slate-900 underline decoration-amber-500 decoration-wavy dark:bg-amber-500/25 dark:text-amber-100">
                  lots of doctors basically trust
                </mark>{" "}
                the fluent prose even when subtle dosage mistakes sneak in{" "}
                <mark className="rounded bg-rose-100 px-1 font-mono text-[11.5px] text-rose-900 dark:bg-rose-500/25 dark:text-rose-100">
                  (Lewis et al., 2020)
                </mark>
                .
              </p>

              <div className="mt-4 border-t border-dashed border-slate-200 pt-3 dark:border-slate-700">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  References (flush-left, missing DOI)
                </p>
                <p className="rounded bg-rose-50/70 p-2 font-mono text-[11px] text-slate-700 ring-1 ring-rose-100 dark:bg-rose-500/10 dark:text-slate-300 dark:ring-rose-500/25">
                  Lewis, P., Perez, E. (2020). Retrieval-augmented generation for
                  knowledge-intensive NLP tasks. NeurIPS 33.{" "}
                  <span className="font-semibold text-rose-700 dark:text-rose-300">[MISSING DOI]</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Right: Formatted Publication-Ready Preview */}
        {view !== "before" && (
          <div className="bg-white p-5 dark:bg-[#182016] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Publication-Ready ({spec.shortName})
                </span>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                Score: 100%
              </span>
            </div>

            <div className="paper-sheet rounded-xl border border-slate-200/90 p-5 font-serif text-[13px] text-slate-900 dark:border-slate-700/80 dark:text-slate-100">
              {/* Running head & page number */}
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 font-mono text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <span>
                  {spec.runningHeadRequired
                    ? "ADAPTIVE RETRIEVAL-AUGMENTED VERIFICATION"
                    : `${spec.shortName.toUpperCase()} · ${spec.pageSize} · ${spec.marginInches.top}" MARGINS`}
                </span>
                <span>
                  {spec.pageNumberPosition === "top-right" ? "1" : `${spec.fontFamily} ${spec.fontSizePt}pt`}
                </span>
              </div>

              <div className={cn(isTwoCol ? "grid grid-cols-2 gap-4" : "")}>
                <div>
                  <h4
                    className={cn(
                      "mb-2 text-[13.5px] font-bold text-slate-900 dark:text-slate-50",
                      spec.headingStyle === "title-bold-center" && "text-center",
                      spec.headingStyle === "roman-caps" && "text-center text-[11.5px] tracking-wider"
                    )}
                  >
                    {spec.headingStyle === "roman-caps"
                      ? "I. INTRODUCTION"
                      : spec.headingStyle === "numbered-decimal"
                        ? "1. Introduction"
                        : "Introduction"}
                  </h4>
                  <p
                    className="text-slate-800 dark:text-slate-200"
                    style={{
                      lineHeight: spec.lineSpacing === 2 ? "1.75" : spec.lineSpacing === 1.5 ? "1.5" : "1.35",
                    }}
                  >
                    Recent clinical pilots show that generative language models
                    accelerate drafting workflows, and{" "}
                    <span className="rounded bg-emerald-50 px-1 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
                      many clinicians frequently rely on
                    </span>{" "}
                    the fluent prose even when subtle dosage errors are introduced{" "}
                    <span className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1 font-mono text-[11px] font-medium text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                      <Lock className="h-2.5 w-2.5" />
                      {formattedCite}
                    </span>
                    .
                  </p>
                </div>

                <div
                  className={cn(
                    isTwoCol ? "border-l border-slate-100 pl-4 dark:border-slate-800" : "mt-4 border-t border-slate-100 pt-3 dark:border-slate-800"
                  )}
                >
                  <p
                    className={cn(
                      "mb-1.5 text-[11.5px] font-bold text-slate-900 dark:text-slate-100",
                      spec.headingStyle === "title-bold-center" && "text-center"
                    )}
                  >
                    {spec.referenceHeading}
                  </p>
                  <p
                    className="pl-5 -indent-5 text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    {formattedRef}{" "}
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Crossref
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer CTA inside preview */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-mono">
            <FileCode2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Structured AST pipeline
          </span>
          <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">|</span>
          <span className="hidden sm:inline">
            Exports: Clean <code className="font-mono">.docx</code> · Tracked Changes{" "}
            <code className="font-mono">.docx</code> · Audit{" "}
            <code className="font-mono">.pdf/.md</code> ·{" "}
            <code className="font-mono">.tex</code>
          </span>
        </div>
        <Link
          href={`/workspace?sample=apa-imrad&style=${selectedStyle}`}
          className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          Open in split-screen editor
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
