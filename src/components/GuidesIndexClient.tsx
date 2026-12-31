"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, Search } from "lucide-react";
import { STYLE_GROUP_LABELS, STYLE_LIST } from "@/lib/styles";
import { getRuleUpdateForStyle } from "@/lib/rule-updates";
import { StyleGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: Array<{ id: StyleGroup | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "author-date", label: "Author-Date" },
  { id: "author-page", label: "Author-Page" },
  { id: "medical", label: "Medical" },
  { id: "stem", label: "STEM" },
  { id: "humanities-law", label: "Law & Humanities" },
  { id: "venue", label: "Venues" },
];

export function GuidesIndexClient() {
  const [group, setGroup] = useState<StyleGroup | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return STYLE_LIST.filter((s) => {
      if (group === "venue") {
        if (s.category !== "venue") return false;
      } else if (group !== "all" && s.styleGroup !== group) {
        return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.shortName.toLowerCase().includes(q) ||
          s.discipline.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.badge.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [group, query]);

  return (
    <div>
      {/* Controls */}
      <div className="mb-8 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#182016]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by style name, discipline, or venue (e.g. APA, Bluebook, chemistry, NeurIPS)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setGroup(f.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition",
                  group === f.id
                    ? "border-indigo-600 bg-indigo-700 text-white dark:border-indigo-400 dark:bg-indigo-500"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} of {STYLE_LIST.length} guides
          </span>
        </div>
      </div>

      {/* Guide Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((s) => {
          const meta = getRuleUpdateForStyle(s);
          return (
            <article
              key={s.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-[#182016] dark:hover:border-indigo-500/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {STYLE_GROUP_LABELS[s.styleGroup ?? "author-date"]}
                  </span>
                  <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-50">
                    {s.name}
                  </h2>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {s.edition}
                  </p>
                </div>
                {s.pageLimit && (
                  <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {s.pageLimit}p max
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {s.discipline}
              </p>

              <div className="mt-3 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 font-mono text-[10.5px] dark:border-slate-800 dark:bg-[#111610]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Layout</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {s.fontFamily.split(" ")[0]} {s.fontSizePt}pt · {s.lineSpacing}x · {s.columns}-col · {s.pageSize}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">In-text</span>
                  <span className="text-slate-800 dark:text-slate-200">{s.sampleInText}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">List order</span>
                  <span className="capitalize text-slate-800 dark:text-slate-200">
                    {s.referenceHeading} ({s.referenceOrdering})
                  </span>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 font-serif text-[11.5px] italic text-slate-600 dark:text-slate-400">
                {s.sampleReference}
              </p>

              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                {meta.sourceUrl ? (
                  <a
                    href={meta.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    Official guide
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="font-mono text-[10px] text-slate-400">{s.badge}</span>
                )}
                <Link
                  href={`/workspace?sample=apa-imrad&style=${s.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  Open in Workspace
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
