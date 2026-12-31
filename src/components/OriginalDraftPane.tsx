"use client";

import { AlertTriangle } from "lucide-react";
import { AuditError, DocumentAST } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Highlights original error snippets inside a block's plain text */
function renderHighlightedText(
  text: string,
  issues: AuditError[],
  activeIssueId: string | null,
  onSelectIssue: (id: string) => void
) {
  const inlineIssues = issues.filter(
    (e) =>
      e.original_snippet &&
      e.original_snippet.length >= 3 &&
      text.includes(e.original_snippet)
  );
  if (inlineIssues.length === 0) return text;

  // Build non-overlapping ranges
  const ranges: { start: number; end: number; issue: AuditError }[] = [];
  for (const issue of inlineIssues) {
    const start = text.indexOf(issue.original_snippet);
    if (start === -1) continue;
    const end = start + issue.original_snippet.length;
    if (ranges.some((r) => !(end <= r.start || start >= r.end))) continue;
    ranges.push({ start, end, issue });
  }
  ranges.sort((a, b) => a.start - b.start);

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, i) => {
    if (r.start > cursor) {
      nodes.push(<span key={`t-${i}`}>{text.slice(cursor, r.start)}</span>);
    }
    const isActive = activeIssueId === r.issue.id;
    const isAccepted = r.issue.status === "accepted";
    nodes.push(
      <mark
        key={`m-${r.issue.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelectIssue(r.issue.id);
        }}
        className={cn(
          "cursor-pointer rounded px-0.5 transition",
          isAccepted
            ? "bg-emerald-50 text-emerald-900 line-through decoration-emerald-500/70 dark:bg-emerald-500/15 dark:text-emerald-300"
            : r.issue.severity === "critical"
              ? "bg-rose-100 text-rose-950 underline decoration-rose-500 decoration-wavy dark:bg-rose-500/25 dark:text-rose-100"
              : r.issue.severity === "warning"
                ? "bg-amber-100 text-amber-950 underline decoration-amber-500 decoration-wavy dark:bg-amber-500/25 dark:text-amber-100"
                : "bg-indigo-100 text-indigo-950 underline decoration-indigo-500 decoration-dotted dark:bg-indigo-500/25 dark:text-indigo-100",
          isActive && "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900"
        )}
        title={`${r.issue.rule}: ${r.issue.rule_title}`}
      >
        {text.slice(r.start, r.end)}
      </mark>
    );
    cursor = r.end;
  });
  if (cursor < text.length) nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  return nodes;
}

export function OriginalDraftPane({
  ast,
  errors,
  activeIssueId,
  onSelectIssue,
}: {
  ast: DocumentAST;
  errors: AuditError[];
  activeIssueId: string | null;
  onSelectIssue: (id: string) => void;
}) {
  const m = ast.metadata;
  const globalIssues = errors.filter((e) => e.layer === 1 && !e.target_id);
  const abstractIssue = errors.find((e) => e.target_id === "abstract");

  return (
    <div className="pane-scroll h-full overflow-y-auto bg-slate-100/70 p-4 dark:bg-[#111610] sm:p-6">
      <div className="mx-auto max-w-[680px] rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        {/* Detected raw formatting diagnostics banner */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-3 font-mono text-[10px] dark:border-slate-700/80">
          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
            <AlertTriangle className="h-3 w-3" />
            ORIGINAL:
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {m.fontFamily} {m.fontSizePt}pt
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {m.lineSpacing}× spacing
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {m.marginInches.top}&quot; margins
          </span>
          {globalIssues.slice(0, 2).map((gi) => (
            <button
              key={gi.id}
              type="button"
              onClick={() => onSelectIssue(gi.id)}
              className={cn(
                "rounded px-1.5 py-0.5 font-medium transition",
                gi.status === "accepted"
                  ? "bg-emerald-50 text-emerald-700 line-through dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              )}
            >
              {gi.rule}
            </button>
          ))}
        </div>

        {/* Title & Authors */}
        <h1 className="text-lg font-bold leading-snug text-slate-900 dark:text-slate-50">
          {ast.title}
        </h1>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {ast.authors.join(", ")} · {ast.affiliation}
        </p>

        {/* Abstract */}
        <div
          id="orig-abstract"
          onClick={() => abstractIssue && onSelectIssue(abstractIssue.id)}
          className={cn(
            "mt-5 rounded-lg p-3 text-[12.5px] leading-relaxed text-slate-700 transition dark:text-slate-300",
            abstractIssue && abstractIssue.status !== "accepted"
              ? "cursor-pointer bg-amber-50/70 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30"
              : "bg-slate-50/80 dark:bg-slate-800/50",
            abstractIssue && activeIssueId === abstractIssue.id && "ring-2 ring-indigo-500"
          )}
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Abstract
            </span>
            {abstractIssue && (
              <span className="font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                {abstractIssue.rule}
              </span>
            )}
          </div>
          <p>{ast.abstract}</p>
        </div>

        {/* Sections */}
        <div className="mt-6 space-y-5">
          {ast.sections.map((sec) => {
            const secIssue = errors.find((e) => e.target_id === sec.id);
            return (
              <div key={sec.id} id={`orig-${sec.id}`}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                    H{sec.level}
                  </span>
                  <h2
                    className={cn(
                      "font-semibold text-slate-900 dark:text-slate-100",
                      sec.level === 1 ? "text-[14.5px]" : "text-[13px]",
                      secIssue &&
                        secIssue.status !== "accepted" &&
                        "cursor-pointer rounded bg-amber-100/80 px-1 dark:bg-amber-500/20"
                    )}
                    onClick={() => secIssue && onSelectIssue(secIssue.id)}
                  >
                    {sec.heading}
                  </h2>
                  {secIssue && (
                    <button
                      type="button"
                      onClick={() => onSelectIssue(secIssue.id)}
                      className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                    >
                      {secIssue.rule}
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {sec.blocks.map((blk) => {
                    const blkIssues = errors.filter((e) => e.target_id === blk.id);
                    const isHighlighted = blkIssues.some((i) => i.id === activeIssueId);

                    if (blk.type === "table") {
                      return (
                        <div
                          key={blk.id}
                          id={`orig-${blk.id}`}
                          onClick={() => blkIssues[0] && onSelectIssue(blkIssues[0].id)}
                          className={cn(
                            "rounded-lg border p-3 text-[11px] dark:text-slate-300",
                            blkIssues.length > 0 && blkIssues[0].status !== "accepted"
                              ? "cursor-pointer border-indigo-200 bg-indigo-50/40 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                              : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50",
                            isHighlighted && "ring-2 ring-indigo-500"
                          )}
                        >
                          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{blk.label || "Table"} (unformatted caption)</span>
                            {blkIssues[0] && (
                              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                                {blkIssues[0].rule}
                              </span>
                            )}
                          </div>
                          {blk.rows && (
                            <div className="overflow-x-auto">
                              <table className="w-full border-collapse text-left">
                                <tbody>
                                  {blk.rows.map((r, ri) => (
                                    <tr key={ri} className="border-b border-slate-200 dark:border-slate-700">
                                      {r.map((c, ci) => (
                                        <td
                                          key={ci}
                                          className={cn(
                                            "px-2 py-1",
                                            ri === 0 && "font-semibold text-slate-800 dark:text-slate-100"
                                          )}
                                        >
                                          {c}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (blk.type === "figure") {
                      return (
                        <div
                          key={blk.id}
                          id={`orig-${blk.id}`}
                          onClick={() => blkIssues[0] && onSelectIssue(blkIssues[0].id)}
                          className={cn(
                            "rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-center text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400",
                            blkIssues[0] && "cursor-pointer",
                            isHighlighted && "ring-2 ring-indigo-500"
                          )}
                        >
                          [{blk.label || "Figure"}: {blk.text}]
                          {blkIssues[0] && (
                            <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                              {blkIssues[0].rule}
                            </span>
                          )}
                        </div>
                      );
                    }

                    return (
                      <p
                        key={blk.id}
                        id={`orig-${blk.id}`}
                        className={cn(
                          "rounded px-1.5 py-1 text-[12.5px] leading-relaxed text-slate-700 transition dark:text-slate-300",
                          isHighlighted && "bg-indigo-50/50 ring-1 ring-indigo-300 dark:bg-indigo-500/15 dark:ring-indigo-500/50"
                        )}
                      >
                        {renderHighlightedText(blk.text, blkIssues, activeIssueId, onSelectIssue)}
                      </p>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Original References */}
        {ast.references.length > 0 && (
          <div className="mt-7 border-t border-dashed border-slate-200 pt-5 dark:border-slate-700/80">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              References (Raw Draft)
            </h3>
            <div className="space-y-2">
              {ast.references.map((ref) => {
                const refIssues = errors.filter((e) => e.target_id === ref.id);
                const hasOpen = refIssues.some((e) => e.status !== "accepted");
                const isActive = refIssues.some((e) => e.id === activeIssueId);
                return (
                  <div
                    key={ref.id}
                    id={`orig-${ref.id}`}
                    onClick={() => refIssues[0] && onSelectIssue(refIssues[0].id)}
                    className={cn(
                      "rounded-lg p-2.5 text-[11.5px] leading-relaxed text-slate-700 transition dark:text-slate-300",
                      hasOpen
                        ? "cursor-pointer bg-rose-50/70 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:ring-rose-500/30"
                        : "bg-slate-50/80 dark:bg-slate-800/50",
                      isActive && "ring-2 ring-indigo-500"
                    )}
                  >
                    <p>{ref.raw}</p>
                    {refIssues.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {refIssues.map((ri) => (
                          <span
                            key={ri.id}
                            className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-500/30"
                          >
                            {ri.rule}: {ri.rule_title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
