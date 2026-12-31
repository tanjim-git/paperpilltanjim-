"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { StyleId, StyleRuleSpec } from "@/lib/types";
import { RuleUpdateEntry, getRuleUpdateForStyle } from "@/lib/rule-updates";
import { cn } from "@/lib/utils";

interface RuleCheckResult {
  checked_at: string;
  source_reachable: boolean | null;
  active: RuleUpdateEntry;
  updated_styles: RuleUpdateEntry[];
}

const FONT_OPTIONS = [
  "Times New Roman",
  "Arial",
  "Calibri",
  "Georgia",
  "Garamond",
];

const SPACING_OPTIONS = [1.0, 1.15, 1.5, 2.0];

export function RuleInspectorModal({
  open,
  onClose,
  styleSpec,
  baseStyleSpec,
  onReaudit,
  onApplyOverrides,
  onSelectStyle,
}: {
  open: boolean;
  onClose: () => void;
  styleSpec: StyleRuleSpec;
  baseStyleSpec?: StyleRuleSpec;
  onReaudit?: () => void;
  onApplyOverrides?: (overrides: Partial<StyleRuleSpec> | undefined) => void;
  onSelectStyle?: (styleId: StyleId) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<RuleCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Editable rule override state
  const [editOpen, setEditOpen] = useState(false);
  const [fontFamily, setFontFamily] = useState(styleSpec.fontFamily);
  const [fontSizePt, setFontSizePt] = useState(styleSpec.fontSizePt);
  const [lineSpacing, setLineSpacing] = useState(styleSpec.lineSpacing);
  const [marginTop, setMarginTop] = useState(styleSpec.marginInches.top);
  const [marginRight, setMarginRight] = useState(styleSpec.marginInches.right);
  const [marginBottom, setMarginBottom] = useState(styleSpec.marginInches.bottom);
  const [marginLeft, setMarginLeft] = useState(styleSpec.marginInches.left);
  const [abstractMaxWords, setAbstractMaxWords] = useState(styleSpec.abstractMaxWords);
  const [pageLimit, setPageLimit] = useState<string>(
    styleSpec.pageLimit ? String(styleSpec.pageLimit) : ""
  );
  const [wordBudget, setWordBudget] = useState<string>(
    styleSpec.wordBudget ? String(styleSpec.wordBudget) : ""
  );

  // Sync local form whenever the active style changes or modal opens
  useEffect(() => {
    if (!open) return;
    setFontFamily(styleSpec.fontFamily);
    setFontSizePt(styleSpec.fontSizePt);
    setLineSpacing(styleSpec.lineSpacing);
    setMarginTop(styleSpec.marginInches.top);
    setMarginRight(styleSpec.marginInches.right);
    setMarginBottom(styleSpec.marginInches.bottom);
    setMarginLeft(styleSpec.marginInches.left);
    setAbstractMaxWords(styleSpec.abstractMaxWords);
    setPageLimit(styleSpec.pageLimit ? String(styleSpec.pageLimit) : "");
    setWordBudget(styleSpec.wordBudget ? String(styleSpec.wordBudget) : "");
  }, [open, styleSpec]);

  // Escape-to-close + focus trap + focus restoration on close
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const localEntry = getRuleUpdateForStyle(styleSpec);
  const activeEntry =
    result?.active.styleId === styleSpec.id ? result.active : localEntry;

  const baseline = baseStyleSpec ?? styleSpec;
  const hasModifications =
    fontFamily !== baseline.fontFamily ||
    fontSizePt !== baseline.fontSizePt ||
    Math.abs(lineSpacing - baseline.lineSpacing) > 0.01 ||
    Math.abs(marginTop - baseline.marginInches.top) > 0.01 ||
    Math.abs(marginRight - baseline.marginInches.right) > 0.01 ||
    Math.abs(marginBottom - baseline.marginInches.bottom) > 0.01 ||
    Math.abs(marginLeft - baseline.marginInches.left) > 0.01 ||
    abstractMaxWords !== baseline.abstractMaxWords ||
    (pageLimit ? Number(pageLimit) : undefined) !== baseline.pageLimit ||
    (wordBudget ? Number(wordBudget) : undefined) !== baseline.wordBudget;

  async function runCheck(targetStyleId: StyleId = styleSpec.id) {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/rules/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ styleId: targetStyleId, verifySource: true }),
      });
      const data = (await res.json()) as RuleCheckResult;
      if (!res.ok) throw new Error("Rule check failed");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check rules");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (open) {
      void runCheck(styleSpec.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, styleSpec.id]);

  if (!open) return null;

  function handleResetToDefaults() {
    setFontFamily(baseline.fontFamily);
    setFontSizePt(baseline.fontSizePt);
    setLineSpacing(baseline.lineSpacing);
    setMarginTop(baseline.marginInches.top);
    setMarginRight(baseline.marginInches.right);
    setMarginBottom(baseline.marginInches.bottom);
    setMarginLeft(baseline.marginInches.left);
    setAbstractMaxWords(baseline.abstractMaxWords);
    setPageLimit(baseline.pageLimit ? String(baseline.pageLimit) : "");
    setWordBudget(baseline.wordBudget ? String(baseline.wordBudget) : "");
    onApplyOverrides?.(undefined);
  }

  function handleApplyAndReaudit() {
    if (onApplyOverrides) {
      const nextOverrides: Partial<StyleRuleSpec> = {
        fontFamily,
        fontSizePt: Math.max(8, Math.min(16, Number(fontSizePt) || baseline.fontSizePt)),
        lineSpacing: Number(lineSpacing) || baseline.lineSpacing,
        marginInches: {
          top: Math.max(0.25, Math.min(2.5, Number(marginTop) || 1)),
          right: Math.max(0.25, Math.min(2.5, Number(marginRight) || 1)),
          bottom: Math.max(0.25, Math.min(2.5, Number(marginBottom) || 1)),
          left: Math.max(0.25, Math.min(2.5, Number(marginLeft) || 1)),
        },
        abstractMaxWords: Math.max(50, Math.min(1000, Number(abstractMaxWords) || 250)),
        pageLimit: pageLimit.trim() ? Math.max(1, Number(pageLimit)) : undefined,
        wordBudget: wordBudget.trim() ? Math.max(100, Number(wordBudget)) : undefined,
      };
      onApplyOverrides(hasModifications ? nextOverrides : undefined);
    } else {
      onReaudit?.();
    }
    onClose();
  }

  const specRows: Array<{ label: string; value: string }> = [
    {
      label: "Typography",
      value: `${fontFamily}, ${fontSizePt} pt`,
    },
    {
      label: "Line spacing",
      value: `${lineSpacing}x`,
    },
    {
      label: "Page & columns",
      value: `${styleSpec.pageSize}, ${styleSpec.columns}-column`,
    },
    {
      label: "Margins (T/R/B/L)",
      value: `${marginTop}" / ${marginRight}" / ${marginBottom}" / ${marginLeft}"`,
    },
    {
      label: "Running head",
      value: styleSpec.runningHeadRequired
        ? `Required (max ${styleSpec.runningHeadMaxChars} chars)`
        : "Optional",
    },
    {
      label: "Page numbers",
      value: styleSpec.pageNumberPosition.replace("-", " "),
    },
    {
      label: "Hanging indent",
      value: `${styleSpec.hangingIndentInches}"`,
    },
    {
      label: "Citation format",
      value: `${styleSpec.citationFormat} (${styleSpec.sampleInText})`,
    },
    {
      label: "Reference heading",
      value: `${styleSpec.referenceHeading} (${styleSpec.referenceOrdering})`,
    },
    {
      label: "DOIs",
      value: styleSpec.requireDoi ? "Required (Crossref + DataCite)" : "Optional",
    },
    {
      label: "Abstract limit",
      value: `${abstractMaxWords} words`,
    },
    {
      label: "Stat decimals",
      value:
        styleSpec.leadingZeroStats === "omit"
          ? "Omit leading zero (p < .001)"
          : "Require leading zero (p < 0.001)",
    },
    {
      label: "Captions",
      value: `Tables ${styleSpec.tableCaptionPosition}, Figures ${styleSpec.figureCaptionPosition}`,
    },
  ];

  if (pageLimit.trim() || wordBudget.trim()) {
    specRows.push({
      label: "Venue budget",
      value: `${pageLimit.trim() ? `${pageLimit} pages` : ""}${
        pageLimit.trim() && wordBudget.trim() ? " / " : ""
      }${wordBudget.trim() ? `${Number(wordBudget).toLocaleString()} words` : ""}`,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rule-inspector-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#182016]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2
                id="rule-inspector-title"
                className="text-sm font-bold text-slate-900 dark:text-slate-50"
              >
                {styleSpec.name}
              </h2>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold",
                  activeEntry.status === "updated"
                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
                )}
              >
                {activeEntry.status === "updated" ? "Recently updated" : "Current"}
              </span>
              {hasModifications && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:ring-indigo-500/40">
                  Custom overrides
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {activeEntry.edition} · Effective {activeEntry.effectiveYear}
              {result?.checked_at
                ? ` · Checked ${new Date(result.checked_at).toLocaleTimeString()}`
                : ""}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close rule inspector"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="pane-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
              {error}
            </div>
          )}

          {/* Edition highlights */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#111610]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Key edition notes
              </span>
              {activeEntry.sourceUrl && (
                <a
                  href={activeEntry.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                >
                  Official guide
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {activeEntry.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            {result?.source_reachable !== null && result?.source_reachable !== undefined && (
              <p className="mt-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                Official source status:{" "}
                <span
                  className={
                    result.source_reachable
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  }
                >
                  {result.source_reachable ? "Online and verified" : "Offline fallback used"}
                </span>
              </p>
            )}
          </div>

          {/* Editable Rule Overrides */}
          {onApplyOverrides && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1b2419]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Customize rule overrides
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tweak spacing, font, margins, abstract cap, or page limit on the fly.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {hasModifications && (
                    <button
                      type="button"
                      onClick={handleResetToDefaults}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditOpen((v) => !v)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-[11px] font-semibold transition",
                      editOpen
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    )}
                  >
                    {editOpen ? "Hide editor" : "Edit rules"}
                  </button>
                </div>
              </div>

              {editOpen && (
                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-3">
                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Font family
                    </span>
                    <select
                      aria-label="Override font family"
                      value={fontFamily}
                      onChange={(e) => setFontFamily(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Font size (pt)
                    </span>
                    <input
                      aria-label="Override font size"
                      type="number"
                      min={8}
                      max={16}
                      step={0.5}
                      value={fontSizePt}
                      onChange={(e) => setFontSizePt(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Line spacing
                    </span>
                    <select
                      aria-label="Override line spacing"
                      value={lineSpacing}
                      onChange={(e) => setLineSpacing(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {SPACING_OPTIONS.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}x
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1 sm:col-span-3">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Margins in inches (Top / Right / Bottom / Left)
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Top", val: marginTop, set: setMarginTop },
                        { label: "Right", val: marginRight, set: setMarginRight },
                        { label: "Bottom", val: marginBottom, set: setMarginBottom },
                        { label: "Left", val: marginLeft, set: setMarginLeft },
                      ].map((m) => (
                        <input
                          key={m.label}
                          aria-label={`${m.label} margin`}
                          type="number"
                          min={0.25}
                          max={2.5}
                          step={0.05}
                          value={m.val}
                          onChange={(e) => m.set(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          title={`${m.label} margin (inches)`}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Abstract max words
                    </span>
                    <input
                      aria-label="Override abstract max words"
                      type="number"
                      min={50}
                      max={1000}
                      step={10}
                      value={abstractMaxWords}
                      onChange={(e) => setAbstractMaxWords(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Page limit (optional)
                    </span>
                    <input
                      aria-label="Override page limit"
                      type="number"
                      min={1}
                      max={200}
                      placeholder="None"
                      value={pageLimit}
                      onChange={(e) => setPageLimit(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                      Word budget (optional)
                    </span>
                    <input
                      aria-label="Override word budget"
                      type="number"
                      min={100}
                      max={100000}
                      step={100}
                      placeholder="None"
                      value={wordBudget}
                      onChange={(e) => setWordBudget(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Exact live rule table */}
          <div>
            <h3 className="mb-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              Active rule specification
            </h3>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {specRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-[11.5px] dark:border-slate-800 dark:bg-[#1b2419]"
                >
                  <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
                  <span className="truncate font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Clickable recently updated style guides */}
          {result?.updated_styles && result.updated_styles.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Recently updated editions ({result.updated_styles.length})
                </h3>
                {onSelectStyle && (
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    Click a chip to switch and inspect notes
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.updated_styles.map((u) => {
                  const isCurrent = u.styleId === styleSpec.id;
                  return (
                    <button
                      key={u.styleId}
                      type="button"
                      onClick={() => {
                        if (onSelectStyle) {
                          onSelectStyle(u.styleId);
                        } else {
                          void runCheck(u.styleId);
                        }
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-[10.5px] transition",
                        isCurrent
                          ? "border-indigo-500 bg-indigo-50 font-semibold text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50"
                      )}
                    >
                      {u.shortName} · {u.effectiveYear}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3 dark:border-slate-800 dark:bg-[#111610]">
          <button
            type="button"
            disabled={checking}
            onClick={() => void runCheck(styleSpec.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {checking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Check updated rules
          </button>

          <div className="flex items-center gap-2">
            {(onReaudit || onApplyOverrides) && (
              <button
                type="button"
                onClick={handleApplyAndReaudit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                {hasModifications ? "Apply & re-audit" : "Re-audit manuscript now"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
