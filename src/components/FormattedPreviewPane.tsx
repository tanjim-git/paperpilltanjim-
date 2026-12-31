"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, Pencil, ShieldAlert } from "lucide-react";
import { DocumentAST, StyleRuleSpec } from "@/lib/types";
import { formatHeadingLabel, formatReferenceEntry } from "@/lib/styles";
import { cn, countWords, parseInlineItalicSegments } from "@/lib/utils";

export interface InlineEditCallbacks {
  onUpdateTitle?: (nextTitle: string) => void;
  onUpdateAbstract?: (nextAbstract: string) => void;
  onUpdateBlockText?: (sectionId: string, blockId: string, nextText: string) => void;
}

export function FormattedPreviewPane({
  ast,
  styleSpec,
  activeTargetId,
  editable = true,
  paperMode = "auto",
  onEdit,
}: {
  ast: DocumentAST;
  styleSpec: StyleRuleSpec;
  activeTargetId?: string | null;
  editable?: boolean;
  paperMode?: "auto" | "light";
  onEdit?: InlineEditCallbacks;
}) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftVal, setDraftVal] = useState<string>("");

  const isTwoCol = styleSpec.columns === 2;
  const lineHeight =
    styleSpec.lineSpacing >= 1.9 ? 1.85 : styleSpec.lineSpacing === 1.5 ? 1.55 : 1.38;

  const fontClass = styleSpec.fontFamily.toLowerCase().includes("arial")
    ? "font-sans"
    : "font-serif";

  const abstractWordCount = countWords(ast.abstract);
  const abstractOverLimit = abstractWordCount > styleSpec.abstractMaxWords;

  function beginEdit(key: string, currentValue: string) {
    if (!editable || !onEdit) return;
    setEditingKey(key);
    setDraftVal(currentValue);
  }

  function cancelEdit() {
    setEditingKey(null);
    setDraftVal("");
  }

  function commitTitle() {
    const trimmed = draftVal.trim();
    if (trimmed && trimmed !== ast.title) {
      onEdit?.onUpdateTitle?.(trimmed);
    }
    cancelEdit();
  }

  function commitAbstract() {
    const trimmed = draftVal.trim();
    if (trimmed !== ast.abstract) {
      onEdit?.onUpdateAbstract?.(trimmed);
    }
    cancelEdit();
  }

  function commitBlock(sectionId: string, blockId: string, original: string) {
    const trimmed = draftVal.trim();
    if (trimmed !== original) {
      onEdit?.onUpdateBlockText?.(sectionId, blockId, trimmed);
    }
    cancelEdit();
  }

  const forceLightPaper = paperMode === "light";

  return (
    <div className="pane-scroll h-full overflow-y-auto bg-slate-200/50 p-4 dark:bg-[#0e130d] sm:p-6">
      <div
        className={cn(
          "mx-auto max-w-[720px] rounded-md border px-8 py-8 sm:px-11 sm:py-10",
          forceLightPaper
            ? "bg-[#fdfcf9] border-[#d5d9d2] text-[#1b2319] shadow-[0_14px_36px_-14px_rgba(0,0,0,0.45)] light-paper-override"
            : "paper-sheet border-slate-200/90 text-slate-900 dark:border-slate-700/80 dark:text-slate-100",
          fontClass
        )}
      >
        {/* Page Header / Running Head */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 font-mono text-[10px] tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
          <span className="truncate max-w-full">
            {styleSpec.runningHeadRequired
              ? ast.runningHead.toUpperCase().slice(0, styleSpec.runningHeadMaxChars)
              : `${styleSpec.shortName.toUpperCase()} · ${styleSpec.pageSize}`}
          </span>
          <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            {editable && onEdit && (
              <span className="hidden items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[9.5px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400 xl:inline-flex">
                <Pencil className="h-2.5 w-2.5" />
                Click to edit
              </span>
            )}
            <span>
              {styleSpec.fontFamily.split(" ")[0]} {styleSpec.fontSizePt}pt · {styleSpec.marginInches.top}&quot;
            </span>
            {styleSpec.pageNumberPosition === "top-right" && (
              <span className="font-semibold text-slate-700 dark:text-slate-300">1</span>
            )}
          </div>
        </div>

        {/* Title Block (inline editable) */}
        <div className="mb-6 text-center">
          {editingKey === "title" ? (
            <div className="space-y-2 text-left">
              <textarea
                autoFocus
                rows={2}
                value={draftVal}
                onChange={(e) => setDraftVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") cancelEdit();
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") commitTitle();
                }}
                onBlur={commitTitle}
                className="w-full rounded-md border border-indigo-400 bg-indigo-50/40 p-2 text-center font-bold leading-snug text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-300 dark:border-indigo-500 dark:bg-indigo-500/10 dark:text-white"
              />
              <p className="text-center font-sans text-[10px] text-slate-400">
                Click outside or Ctrl+Enter to save, Esc to cancel
              </p>
            </div>
          ) : (
            <h1
              onClick={() => beginEdit("title", ast.title)}
              title={editable && onEdit ? "Click to edit title" : undefined}
              className={cn(
                "rounded px-1 font-bold leading-snug text-slate-950 transition dark:text-white",
                styleSpec.id === "ieee" ? "text-[20px]" : "text-[17px]",
                editable &&
                  onEdit &&
                  "cursor-text hover:bg-indigo-50/60 hover:ring-1 hover:ring-indigo-200 dark:hover:bg-indigo-500/10 dark:hover:ring-indigo-500/40"
              )}
            >
              {ast.title}
            </h1>
          )}
          <p className="mt-2 text-[12.5px] text-slate-700 dark:text-slate-300">
            {ast.authors.join(", ")}
          </p>
          <p className="mt-0.5 text-[11.5px] italic text-slate-500 dark:text-slate-400">
            {ast.affiliation}
          </p>
        </div>

        {/* Abstract (inline editable + live word counter) */}
        <div
          id="fmt-abstract"
          className={cn(
            "mb-6 rounded-md p-2 transition",
            activeTargetId === "abstract" &&
              "bg-emerald-50/70 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:ring-emerald-500/40"
          )}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <p
              className={cn(
                "text-[12px] font-bold text-slate-900 dark:text-slate-100",
                styleSpec.headingStyle === "title-bold-center" && "mx-auto text-center"
              )}
            >
              Abstract
            </p>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold",
                editingKey === "abstract"
                  ? countWords(draftVal) > styleSpec.abstractMaxWords
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : abstractOverLimit
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
              )}
            >
              {editingKey === "abstract" ? countWords(draftVal) : abstractWordCount} /{" "}
              {styleSpec.abstractMaxWords} words
            </span>
          </div>

          {editingKey === "abstract" ? (
            <div className="space-y-1.5">
              <textarea
                autoFocus
                rows={7}
                value={draftVal}
                onChange={(e) => setDraftVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") cancelEdit();
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") commitAbstract();
                }}
                onBlur={commitAbstract}
                className="w-full rounded-md border border-indigo-400 bg-indigo-50/40 p-2 text-[12px] leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-300 dark:border-indigo-500 dark:bg-indigo-500/10 dark:text-slate-100"
              />
              <div className="flex items-center justify-between font-sans text-[10px] text-slate-400">
                <span>Live word count updates as you type</span>
                <span>Ctrl+Enter or click away to save</span>
              </div>
            </div>
          ) : (
            <p
              onClick={() => beginEdit("abstract", ast.abstract)}
              title={editable && onEdit ? "Click to edit abstract" : undefined}
              className={cn(
                "rounded px-1 py-0.5 text-[12px] text-slate-800 transition dark:text-slate-200",
                editable &&
                  onEdit &&
                  "cursor-text hover:bg-indigo-50/60 hover:ring-1 hover:ring-indigo-200 dark:hover:bg-indigo-500/10 dark:hover:ring-indigo-500/40"
              )}
              style={{ lineHeight }}
            >
              {ast.abstract}
            </p>
          )}
          {ast.keywords.length > 0 && (
            <p className="mt-2 text-[11.5px] text-slate-700 dark:text-slate-300">
              <span className="font-semibold italic">Keywords:</span>{" "}
              {ast.keywords.join(", ")}
            </p>
          )}
        </div>

        {/* Body Sections */}
        <div className={cn("space-y-5", isTwoCol && "md:columns-2 md:gap-7 md:space-y-4")}>
          {(() => {
            let h1Counter = 0;
            return ast.sections.map((sec) => {
              const displayIdx = sec.level === 1 ? h1Counter++ : h1Counter - 1;
              return (
                <section
                  key={sec.id}
                  id={`fmt-${sec.id}`}
                  className={cn(
                    "break-inside-avoid-column rounded transition",
                    activeTargetId === sec.id &&
                      "bg-emerald-50/60 p-1.5 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:ring-emerald-500/40"
                  )}
                >
                  <h2
                    className={cn(
                      "mb-1.5 font-bold text-slate-950 dark:text-slate-50",
                      sec.level === 1 &&
                        styleSpec.headingStyle === "title-bold-center" &&
                        "text-center text-[13.5px]",
                      sec.level === 1 &&
                        styleSpec.headingStyle === "roman-caps" &&
                        "text-center text-[11.5px] tracking-wider",
                      sec.level === 1 &&
                        styleSpec.headingStyle !== "title-bold-center" &&
                        styleSpec.headingStyle !== "roman-caps" &&
                        "text-[13.5px]",
                      sec.level === 2 && "text-[12.5px]",
                      sec.level >= 3 && "text-[12px] italic"
                    )}
                  >
                    {formatHeadingLabel(sec.heading, Math.max(0, displayIdx), sec.level, styleSpec)}
                  </h2>

                  <div className="space-y-2.5">
                    {sec.blocks.map((blk) => {
                      const isActive = activeTargetId === blk.id;
                      const blkKey = `blk:${sec.id}:${blk.id}`;

                      if (blk.type === "table") {
                        const cap = `${blk.label || "Table"}. ${blk.caption || blk.text}`;
                        return (
                          <div
                            key={blk.id}
                            id={`fmt-${blk.id}`}
                            className={cn(
                              "my-3 break-inside-avoid rounded p-1 transition",
                              isActive &&
                                "bg-emerald-50/60 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:ring-emerald-500/40"
                            )}
                          >
                            {styleSpec.tableCaptionPosition === "above" && (
                              <p className="mb-1 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                                {cap}
                              </p>
                            )}
                            {blk.rows && (
                              <table className="w-full border-collapse border-y border-slate-400 text-[10.5px] dark:border-slate-600">
                                <tbody>
                                  {blk.rows.map((r, ri) => (
                                    <tr
                                      key={ri}
                                      className={cn(
                                        ri === 0 &&
                                          "border-b border-slate-300 font-bold dark:border-slate-700"
                                      )}
                                    >
                                      {r.map((c, ci) => (
                                        <td key={ci} className="px-1.5 py-1">
                                          {c}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                            {styleSpec.tableCaptionPosition === "below" && (
                              <p className="mt-1 text-[10.5px] italic text-slate-700 dark:text-slate-300">
                                {cap}
                              </p>
                            )}
                          </div>
                        );
                      }

                      if (blk.type === "figure") {
                        const cap = `${blk.label || "Figure"}. ${blk.caption || blk.text}`;
                        return (
                          <figure
                            key={blk.id}
                            id={`fmt-${blk.id}`}
                            className={cn(
                              "my-3 break-inside-avoid rounded border border-dashed border-slate-300 bg-slate-50/80 p-3 text-center transition dark:border-slate-700 dark:bg-slate-800/40",
                              isActive && "ring-1 ring-emerald-400"
                            )}
                          >
                            {styleSpec.figureCaptionPosition === "above" && (
                              <figcaption className="mb-1 text-[10.5px] font-bold text-slate-800 dark:text-slate-200">
                                {cap}
                              </figcaption>
                            )}
                            <div className="py-4 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                              [Vector Figure Placeholder · 300 DPI]
                            </div>
                            {styleSpec.figureCaptionPosition === "below" && (
                              <figcaption className="mt-1 text-[10.5px] italic text-slate-700 dark:text-slate-300">
                                {cap}
                              </figcaption>
                            )}
                          </figure>
                        );
                      }

                      if (editingKey === blkKey) {
                        return (
                          <div key={blk.id} id={`fmt-${blk.id}`} className="space-y-1">
                            <textarea
                              autoFocus
                              rows={Math.max(3, Math.ceil(draftVal.length / 72))}
                              value={draftVal}
                              onChange={(e) => setDraftVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Escape") cancelEdit();
                                if ((e.metaKey || e.ctrlKey) && e.key === "Enter")
                                  commitBlock(sec.id, blk.id, blk.text);
                              }}
                              onBlur={() => commitBlock(sec.id, blk.id, blk.text)}
                              className="w-full rounded-md border border-indigo-400 bg-indigo-50/40 p-2 font-serif text-[12px] leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-300 dark:border-indigo-500 dark:bg-indigo-500/10 dark:text-slate-100"
                            />
                            <p className="font-sans text-[10px] text-slate-400">
                              Ctrl+Enter or click away to save, Esc to cancel
                            </p>
                          </div>
                        );
                      }

                      return (
                        <p
                          key={blk.id}
                          id={`fmt-${blk.id}`}
                          onClick={() => beginEdit(blkKey, blk.text)}
                          title={editable && onEdit ? "Click to edit paragraph" : undefined}
                          className={cn(
                            "rounded px-1 text-[12px] text-slate-800 transition dark:text-slate-200",
                            styleSpec.columns === 1 && "indent-6",
                            blk.text.startsWith("[TODO:") &&
                              "border-l-2 border-indigo-400 bg-indigo-50/60 py-1.5 indent-0 font-sans text-[11.5px] italic text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200",
                            isActive &&
                              "bg-emerald-50/70 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:ring-emerald-500/40",
                            editable &&
                              onEdit &&
                              "cursor-text hover:bg-indigo-50/60 hover:ring-1 hover:ring-indigo-200 dark:hover:bg-indigo-500/10 dark:hover:ring-indigo-500/40"
                          )}
                          style={{ lineHeight }}
                        >
                          {parseInlineItalicSegments(blk.text).map((seg, i) =>
                            seg.italic ? (
                              <em key={i} className="italic">
                                {seg.text}
                              </em>
                            ) : (
                              <span key={i}>{seg.text}</span>
                            )
                          )}
                        </p>
                      );
                    })}
                  </div>
                </section>
              );
            });
          })()}
        </div>

        {/* References / Works Cited / Bibliography */}
        {ast.references.length > 0 && (
          <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2
              className={cn(
                "mb-3 text-[13.5px] font-bold text-slate-950 dark:text-slate-50",
                styleSpec.headingStyle === "title-bold-center" && "text-center",
                styleSpec.headingStyle === "roman-caps" &&
                  "text-center text-[11.5px] tracking-wider"
              )}
            >
              {styleSpec.referenceHeading}
            </h2>
            <div className="space-y-2.5">
              {ast.references.map((ref, idx) => (
                <div
                  key={ref.id}
                  id={`fmt-${ref.id}`}
                  className={cn(
                    "rounded px-1.5 py-1 text-[11.5px] text-slate-800 transition dark:text-slate-200",
                    ast.metadata.hasHangingIndent && "pl-7 -indent-7",
                    activeTargetId === ref.id &&
                      "bg-emerald-50/70 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:ring-emerald-500/40",
                    ref.crossrefStatus === "retracted" &&
                      "bg-rose-50/70 ring-1 ring-rose-300 dark:bg-rose-500/10 dark:ring-rose-500/40"
                  )}
                  style={{ lineHeight: Math.min(1.65, lineHeight) }}
                >
                  <span>{formatReferenceEntry(ref, idx, styleSpec)}</span>{" "}
                  {ref.crossrefStatus === "verified" && (
                    <span
                      title={ref.crossrefMessage}
                      className="ml-1 inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 indent-0 font-mono text-[9px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      DOI OK
                    </span>
                  )}
                  {ref.crossrefStatus === "mismatch" && (
                    <span
                      title={ref.crossrefMessage}
                      className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 indent-0 font-mono text-[9px] font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                    >
                      <AlertTriangle className="h-2.5 w-2.5" />
                      YEAR DIFF
                    </span>
                  )}
                  {ref.crossrefStatus === "retracted" && (
                    <span
                      title={ref.crossrefMessage}
                      className="ml-1 inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 indent-0 font-mono text-[9px] font-bold text-rose-800 ring-1 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:ring-rose-500/40"
                    >
                      <ShieldAlert className="h-2.5 w-2.5" />
                      RETRACTED
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Page Number */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-2.5 font-mono text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
            {ast.lockedTerms.length} terms &amp; {ast.citations.length} citations locked
          </span>
          {(styleSpec.pageNumberPosition === "bottom-center" ||
            styleSpec.pageNumberPosition === "bottom-right") && (
            <span className="font-semibold text-slate-700 dark:text-slate-300">Page 1</span>
          )}
        </div>
      </div>
    </div>
  );
}
