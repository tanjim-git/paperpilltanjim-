"use client";

import { useState, useRef, useEffect } from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileDiff,
  FileSpreadsheet,
  FileText,
  Library,
  Loader2,
  Check,
} from "lucide-react";
import { AuditResponse, DocumentAST, StyleRuleSpec } from "@/lib/types";
import {
  exportAuditReportMarkdown,
  exportAuditReportPdf,
  exportCleanDocx,
  exportLatex,
  exportTrackedChangesDocx,
} from "@/lib/exporters";
import { exportBibTex, exportRis } from "@/lib/bibtex";

export function ExportMenu({
  formattedAst,
  audit,
  styleSpec,
}: {
  formattedAst: DocumentAST;
  audit: AuditResponse;
  styleSpec: StyleRuleSpec;
}) {
  const [open, setOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  async function runExport(key: string, fn: () => Promise<void> | void) {
    setBusyKey(key);
    try {
      await fn();
      setDoneKey(key);
      setTimeout(() => setDoneKey(null), 1800);
    } finally {
      setBusyKey(null);
    }
  }

  const items = [
    {
      key: "clean-docx",
      icon: FileText,
      title: "Clean Word Document (.docx)",
      sub: `Native ${styleSpec.shortName} margins, styles & hanging indents`,
      badge: "FREE",
      action: () => exportCleanDocx(formattedAst, styleSpec),
    },
    {
      key: "tracked-docx",
      icon: FileDiff,
      title: "Tracked Changes (.docx)",
      sub: "Native Word w:del / w:ins marks + audit revision log",
      badge: "FREE",
      action: () => exportTrackedChangesDocx(formattedAst, audit.errors, styleSpec),
    },
    {
      key: "report-pdf",
      icon: FileSpreadsheet,
      title: "Audit Report (.pdf)",
      sub: "Paginated compliance scorecards & violation table",
      badge: "FREE",
      action: () => exportAuditReportPdf(formattedAst, audit, styleSpec),
    },
    {
      key: "report-md",
      icon: FileText,
      title: "Audit Report (.md)",
      sub: "Structured Markdown diff summary for Git / Notion",
      badge: "FREE",
      action: () => exportAuditReportMarkdown(formattedAst, audit, styleSpec),
    },
    {
      key: "latex",
      icon: FileCode2,
      title: "LaTeX Source (.tex)",
      sub: `${styleSpec.id === "ieee" ? "IEEEtran conference" : "article"} class with bibliography`,
      badge: "FREE",
      action: () => exportLatex(formattedAst, styleSpec),
    },
    {
      key: "bibtex",
      icon: Library,
      title: "BibTeX References (.bib)",
      sub: "Deduplicated bibliography with verified DOIs",
      badge: "FREE",
      action: () => exportBibTex(formattedAst),
    },
    {
      key: "ris",
      icon: Library,
      title: "RIS Citations (.ris)",
      sub: "Import directly into Zotero, Mendeley, or EndNote",
      badge: "FREE",
      action: () => exportRis(formattedAst),
    },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:bg-indigo-500 dark:hover:bg-indigo-400"
      >
        <Download className="h-3.5 w-3.5" />
        Export
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/50">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/70">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Free Multi-Format Export
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
              No Paywall
            </span>
          </div>
          <div className="p-1.5">
            {items.map((item) => {
              const isBusy = busyKey === item.key;
              const isDone = doneKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => void runExport(item.key, item.action)}
                  className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-indigo-50/70 disabled:opacity-60 dark:hover:bg-indigo-500/15"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-700 dark:text-indigo-400" />
                    ) : isDone ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <item.icon className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      <span className="font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                        {isDone ? "SAVED" : item.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {item.sub}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
