"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  FileCode2,
  Info,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  SunMedium,
  X,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { ScoreRing } from "./ScoreRing";
import { ExportMenu } from "./ExportMenu";
import { OriginalDraftPane } from "./OriginalDraftPane";
import { FormattedPreviewPane } from "./FormattedPreviewPane";
import { RuleInspectorModal } from "./RuleInspectorModal";
import { HistoryDrawer } from "./HistoryDrawer";
import { DraftSnapshot } from "@/lib/draft-history";
import { SAMPLE_PAPERS } from "@/lib/sample-papers";
import {
  PAPER_TYPES,
  STYLE_BY_GROUP,
  STYLE_GROUP_LABELS,
  STYLE_LIST,
  VENUE_LIST,
  resolveStyleSpec,
} from "@/lib/styles";
import {
  applyAuditFixes,
  computeComplianceScores,
  estimatePageCount,
  runDeterministicAudit,
} from "@/lib/audit-engine";
import { loadWorkspaceState, saveWorkspaceState } from "@/lib/storage";
import {
  AuditResponse,
  DocumentAST,
  IssueLayer,
  IssueSeverity,
  PaperType,
  RuleSource,
  StyleId,
  StyleRuleSpec,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type EditorView = "split" | "original" | "formatted" | "json";

export function WorkspaceClient() {
  const searchParams = useSearchParams();

  const [ast, setAst] = useState<DocumentAST | null>(null);
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [ruleSource, setRuleSource] = useState<RuleSource>({ type: "preset", styleId: "apa7" });
  const [paperType, setPaperType] = useState<PaperType>("imrad");
  const [styleSpec, setStyleSpec] = useState<StyleRuleSpec>(STYLE_LIST[0]);

  // Filter / UI state
  const [layerFilter, setLayerFilter] = useState<IssueLayer | "all">("all");
  const [severityFilter, setSeverityFilter] = useState<IssueSeverity | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [editorView, setEditorView] = useState<EditorView>("split");
  const [mobileTab, setMobileTab] = useState<"audit" | "editor">("audit");
  const [isVerifyingCrossref, setIsVerifyingCrossref] = useState(false);
  const [crossrefNotice, setCrossrefNotice] = useState<string | null>(null);
  const [isRunningDeepCheck, setIsRunningDeepCheck] = useState(false);
  const [deepCheckNotice, setDeepCheckNotice] = useState<string | null>(null);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [paperMode, setPaperMode] = useState<"auto" | "light">("auto");
  const [copiedJson, setCopiedJson] = useState(false);

  // Resizable split panes state
  const [sidebarWidth, setSidebarWidth] = useState(375);
  const [splitPct, setSplitPct] = useState(50);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  // Hydrate paper sheet mode preference
  useEffect(() => {
    try {
      const savedPaper = localStorage.getItem("paperpill_paper_mode");
      if (savedPaper === "light" || savedPaper === "auto") setPaperMode(savedPaper);
    } catch {
      // ignore storage errors
    }
  }, []);

  function togglePaperMode() {
    const next = paperMode === "light" ? "auto" : "light";
    setPaperMode(next);
    try {
      localStorage.setItem("paperpill_paper_mode", next);
    } catch {
      // ignore
    }
  }

  function startSidebarResize(e: React.PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(280, Math.min(600, startW + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function startSplitResize(e: React.PointerEvent) {
    e.preventDefault();
    const rect = splitContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const onMove = (ev: PointerEvent) => {
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(28, Math.min(72, pct)));
    };
    const onUp = () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // Hydrate workspace from URL ?sample= or localStorage
  useEffect(() => {
    const sampleId = searchParams.get("sample");
    const styleParam = searchParams.get("style") as StyleId | null;

    if (sampleId) {
      const sample = SAMPLE_PAPERS.find((s) => s.id === sampleId) ?? SAMPLE_PAPERS[0];
      const chosenStyleId: StyleId = styleParam && styleParam !== "custom" ? styleParam : sample.defaultStyle;
      const spec = resolveStyleSpec(chosenStyleId);
      const rs: RuleSource = { type: "preset", styleId: chosenStyleId };
      const result = runDeterministicAudit(sample.ast, spec, sample.defaultPaperType, rs);
      setAst(sample.ast);
      setAudit(result);
      setRuleSource(rs);
      setPaperType(sample.defaultPaperType);
      setStyleSpec(spec);
      saveWorkspaceState({
        ast: sample.ast,
        audit: result,
        ruleSource: rs,
        paperType: sample.defaultPaperType,
        styleSpec: spec,
        savedAt: new Date().toISOString(),
      });
      return;
    }

    const saved = loadWorkspaceState();
    if (saved) {
      setAst(saved.ast);
      setAudit(saved.audit);
      setRuleSource(saved.ruleSource);
      setPaperType(saved.paperType);
      setStyleSpec(saved.styleSpec);
      return;
    }

    // Default fallback to primary sample paper
    const sample = SAMPLE_PAPERS[0];
    const spec = resolveStyleSpec(sample.defaultStyle);
    const rs: RuleSource = { type: "preset", styleId: sample.defaultStyle };
    const result = runDeterministicAudit(sample.ast, spec, sample.defaultPaperType, rs);
    setAst(sample.ast);
    setAudit(result);
    setRuleSource(rs);
    setPaperType(sample.defaultPaperType);
    setStyleSpec(spec);
  }, [searchParams]);

  // Live formatted AST honoring per-issue Accept/Reject toggles
  const formattedAst = useMemo(() => {
    if (!ast || !audit) return null;
    return applyAuditFixes(ast, audit.errors, styleSpec, true);
  }, [ast, audit, styleSpec]);

  // Sync score & updated_ast whenever issues change
  function updateErrors(updater: (errs: AuditResponse["errors"]) => AuditResponse["errors"]) {
    if (!ast || !audit) return;
    const nextErrors = updater(audit.errors);
    const scores = computeComplianceScores(nextErrors);
    const nextAudit: AuditResponse = {
      ...audit,
      errors: nextErrors,
      score: scores.score,
      layer_scores: {
        layer1: scores.layer1,
        layer2: scores.layer2,
        layer3: scores.layer3,
      },
      updated_ast: applyAuditFixes(ast, nextErrors, styleSpec, true),
    };
    setAudit(nextAudit);
    saveWorkspaceState({
      ast,
      audit: nextAudit,
      ruleSource,
      paperType,
      styleSpec,
      savedAt: new Date().toISOString(),
    });
  }

  function handleIssueDecision(id: string, status: "accepted" | "rejected" | "pending") {
    updateErrors((errs) => errs.map((e) => (e.id === id ? { ...e, status } : e)));
  }

  function handleAutoFixAll() {
    updateErrors((errs) =>
      errs.map((e) =>
        e.meta_fix?.kind === "missing_reference" ? e : { ...e, status: "accepted" }
      )
    );
  }

  function handleResetDecisions() {
    updateErrors((errs) => errs.map((e) => ({ ...e, status: "pending" })));
  }

  function handleStyleSwitch(nextStyleId: StyleId) {
    if (!ast) return;
    const nextRuleSource: RuleSource =
      nextStyleId === "custom" && ruleSource.type === "custom_template"
        ? ruleSource
        : { type: "preset", styleId: nextStyleId };
    const nextSpec = resolveStyleSpec(
      nextStyleId,
      nextRuleSource.customOverrides,
      nextRuleSource.templateName
    );
    const nextAudit = runDeterministicAudit(ast, nextSpec, paperType, nextRuleSource);
    setStyleSpec(nextSpec);
    setRuleSource(nextRuleSource);
    setAudit(nextAudit);
    setActiveIssueId(null);
    saveWorkspaceState({
      ast,
      audit: nextAudit,
      ruleSource: nextRuleSource,
      paperType,
      styleSpec: nextSpec,
      savedAt: new Date().toISOString(),
    });
  }

  function handleApplyRuleOverrides(overrides: Partial<StyleRuleSpec> | undefined) {
    if (!ast || !audit) return;
    const nextRuleSource: RuleSource = {
      ...ruleSource,
      customOverrides: overrides,
    };
    const nextSpec = resolveStyleSpec(
      ruleSource.styleId,
      overrides,
      ruleSource.templateName
    );
    const rawReAudit = runDeterministicAudit(ast, nextSpec, paperType, nextRuleSource);
    const priorByKey = new Map(
      audit.errors.map((e) => [`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`, e.status])
    );
    const mergedErrors = rawReAudit.errors.map((e) => ({
      ...e,
      status: priorByKey.get(`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`) ?? e.status,
    }));
    const mergedScores = computeComplianceScores(mergedErrors);
    const nextAudit: AuditResponse = {
      ...rawReAudit,
      errors: mergedErrors,
      score: mergedScores.score,
      layer_scores: {
        layer1: mergedScores.layer1,
        layer2: mergedScores.layer2,
        layer3: mergedScores.layer3,
      },
      updated_ast: applyAuditFixes(ast, mergedErrors, nextSpec, true),
    };
    setRuleSource(nextRuleSource);
    setStyleSpec(nextSpec);
    setAudit(nextAudit);
    setDeepCheckNotice(
      overrides
        ? `Custom overrides applied (${nextSpec.fontFamily} ${nextSpec.fontSizePt}pt, ${nextSpec.lineSpacing}x spacing) and re-audited.`
        : `Reset to default ${nextSpec.shortName} rules and re-audited.`
    );
    saveWorkspaceState({
      ast,
      audit: nextAudit,
      ruleSource: nextRuleSource,
      paperType,
      styleSpec: nextSpec,
      savedAt: new Date().toISOString(),
    });
  }

  async function handleVerifyCrossref() {
    if (!ast || !audit) return;
    setIsVerifyingCrossref(true);
    setCrossrefNotice(null);
    try {
      const res = await fetch("/api/crossref", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ references: ast.references }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification error");

      const updatedRefs = ast.references.map((ref) => {
        const hit = (data.results as Array<{
          id: string;
          doi: string;
          crossrefStatus: DocumentAST["references"][number]["crossrefStatus"];
          crossrefMessage: string;
        }>).find((r) => r.id === ref.id);
        if (!hit) return ref;
        return {
          ...ref,
          doi: hit.doi || ref.doi,
          crossrefStatus: hit.crossrefStatus,
          crossrefMessage: hit.crossrefMessage,
        };
      });

      const updatedBaseAst: DocumentAST = { ...ast, references: updatedRefs };
      const rawReAudit = runDeterministicAudit(updatedBaseAst, styleSpec, paperType, ruleSource);
      // Preserve prior accept/reject decisions across Crossref re-audit
      const priorByKey = new Map(
        audit.errors.map((e) => [`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`, e.status])
      );
      const mergedErrors = rawReAudit.errors.map((e) => ({
        ...e,
        status: priorByKey.get(`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`) ?? e.status,
      }));
      const mergedScores = computeComplianceScores(mergedErrors);
      const reAudit: AuditResponse = {
        ...rawReAudit,
        errors: mergedErrors,
        score: mergedScores.score,
        layer_scores: {
          layer1: mergedScores.layer1,
          layer2: mergedScores.layer2,
          layer3: mergedScores.layer3,
        },
        updated_ast: applyAuditFixes(updatedBaseAst, mergedErrors, styleSpec, true),
      };
      setAst(updatedBaseAst);
      setAudit(reAudit);
      const verifiedCount = updatedRefs.filter((r) => r.crossrefStatus === "verified").length;
      const retractedCount = updatedRefs.filter((r) => r.crossrefStatus === "retracted").length;
      const mismatchCount = updatedRefs.filter((r) => r.crossrefStatus === "mismatch").length;
      const dcNote = data.datacite_hits ? ` (incl. ${data.datacite_hits} DataCite/arXiv)` : "";
      const parts = [
        `Live check${dcNote}: ${verifiedCount}/${updatedRefs.length} verified`,
      ];
      if (retractedCount > 0) parts.push(`${retractedCount} retracted`);
      if (mismatchCount > 0) parts.push(`${mismatchCount} year mismatch`);
      setCrossrefNotice(parts.join(" · "));
      saveWorkspaceState({
        ast: updatedBaseAst,
        audit: reAudit,
        ruleSource,
        paperType,
        styleSpec,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      setCrossrefNotice(err instanceof Error ? err.message : "Crossref check failed");
    } finally {
      setIsVerifyingCrossref(false);
    }
  }

  function applyEditedAst(nextAst: DocumentAST) {
    if (!audit) return;
    const rawReAudit = runDeterministicAudit(nextAst, styleSpec, paperType, ruleSource);
    const priorByKey = new Map(
      audit.errors.map((e) => [`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`, e.status])
    );
    const mergedErrors = rawReAudit.errors.map((e) => ({
      ...e,
      status: priorByKey.get(`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`) ?? e.status,
    }));
    const scores = computeComplianceScores(mergedErrors);
    const nextAudit: AuditResponse = {
      ...rawReAudit,
      errors: mergedErrors,
      score: scores.score,
      layer_scores: {
        layer1: scores.layer1,
        layer2: scores.layer2,
        layer3: scores.layer3,
      },
      updated_ast: applyAuditFixes(nextAst, mergedErrors, styleSpec, true),
    };
    setAst(nextAst);
    setAudit(nextAudit);
    saveWorkspaceState({
      ast: nextAst,
      audit: nextAudit,
      ruleSource,
      paperType,
      styleSpec,
      savedAt: new Date().toISOString(),
    });
  }

  const inlineEditHandlers = {
    onUpdateTitle: (nextTitle: string) => {
      if (!ast) return;
      applyEditedAst({ ...ast, title: nextTitle });
    },
    onUpdateAbstract: (nextAbstract: string) => {
      if (!ast) return;
      applyEditedAst({ ...ast, abstract: nextAbstract });
    },
    onUpdateBlockText: (sectionId: string, blockId: string, nextText: string) => {
      if (!ast) return;
      const existsInBase = ast.sections.some((s) => s.id === sectionId);
      if (!existsInBase) {
        // User edited an auto-added [TODO: ...] section placeholder; promote it into base AST
        const addedSec = formattedAst?.sections.find((s) => s.id === sectionId);
        if (!addedSec) return;
        const promoted = {
          ...addedSec,
          blocks: addedSec.blocks.map((b) =>
            b.id === blockId ? { ...b, text: nextText } : b
          ),
        };
        applyEditedAst({ ...ast, sections: [...ast.sections, promoted] });
        return;
      }
      applyEditedAst({
        ...ast,
        sections: ast.sections.map((s) =>
          s.id !== sectionId
            ? s
            : {
                ...s,
                blocks: s.blocks.map((b) =>
                  b.id === blockId ? { ...b, text: nextText } : b
                ),
              }
        ),
      });
    },
  };

  async function handleRunDeepProseCheck() {
    if (!ast || !audit) return;
    setIsRunningDeepCheck(true);
    setDeepCheckNotice(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ast,
          styleId: styleSpec.id,
          paperType,
          ruleSource,
          deepProseCheck: true,
        }),
      });
      const data = (await res.json()) as AuditResponse;
      if (!res.ok) throw new Error((data as unknown as { error?: string }).error || "Deep check failed");

      const priorByKey = new Map(
        audit.errors.map((e) => [`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`, e.status])
      );
      const mergedErrors = data.errors.map((e) => ({
        ...e,
        status: priorByKey.get(`${e.rule}::${e.target_id ?? ""}::${e.original_snippet}`) ?? e.status,
      }));
      const mergedScores = computeComplianceScores(mergedErrors);
      const nextAudit: AuditResponse = {
        ...data,
        errors: mergedErrors,
        score: mergedScores.score,
        layer_scores: {
          layer1: mergedScores.layer1,
          layer2: mergedScores.layer2,
          layer3: mergedScores.layer3,
        },
        updated_ast: applyAuditFixes(ast, mergedErrors, styleSpec, true),
      };
      setAudit(nextAudit);
      setDeepCheckNotice(data.deep_check_message ?? "Deep prose check finished.");
      saveWorkspaceState({
        ast,
        audit: nextAudit,
        ruleSource,
        paperType,
        styleSpec,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      setDeepCheckNotice(err instanceof Error ? err.message : "Deep prose check failed");
    } finally {
      setIsRunningDeepCheck(false);
    }
  }

  function handleSelectIssue(id: string) {
    setActiveIssueId(id);
    const issue = audit?.errors.find((e) => e.id === id);
    if (!issue?.target_id) return;
    setTimeout(() => {
      document
        .getElementById(`orig-${issue.target_id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      document
        .getElementById(`fmt-${issue.target_id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  function handleCopyJson() {
    if (!audit) return;
    void navigator.clipboard.writeText(JSON.stringify(audit, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  }

  function handleLoadSnapshot(snap: DraftSnapshot) {
    const st = snap.state;
    setAst(st.ast);
    setAudit(st.audit);
    setRuleSource(st.ruleSource);
    setPaperType(st.paperType);
    setStyleSpec(st.styleSpec);
    setActiveIssueId(null);
    setDeepCheckNotice(`Loaded snapshot "${snap.label}".`);
    saveWorkspaceState(st);
  }

  const filteredErrors = useMemo(() => {
    if (!audit) return [];
    return audit.errors.filter((e) => {
      if (layerFilter !== "all" && e.layer !== layerFilter) return false;
      if (severityFilter !== "all" && e.severity !== severityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          e.rule.toLowerCase().includes(q) ||
          e.rule_title.toLowerCase().includes(q) ||
          e.section.toLowerCase().includes(q) ||
          e.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [audit, layerFilter, severityFilter, searchQuery]);

  // Keyboard shortcuts: J/K step issues, A accept, R reject, Escape close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        if (e.key === "Escape") {
          setRulesModalOpen(false);
          setHistoryOpen(false);
        }
        return;
      }

      if (e.key === "Escape") {
        setRulesModalOpen(false);
        setHistoryOpen(false);
        return;
      }

      if (rulesModalOpen || historyOpen || filteredErrors.length === 0) return;

      const key = e.key.toLowerCase();
      if (key === "j" || key === "k") {
        e.preventDefault();
        const currIdx = activeIssueId
          ? filteredErrors.findIndex((err) => err.id === activeIssueId)
          : -1;
        const nextIdx =
          key === "j"
            ? currIdx < filteredErrors.length - 1
              ? currIdx + 1
              : 0
            : currIdx > 0
              ? currIdx - 1
              : filteredErrors.length - 1;
        const nextIssue = filteredErrors[nextIdx];
        if (nextIssue) {
          handleSelectIssue(nextIssue.id);
          setTimeout(() => {
            document
              .getElementById(`card-${nextIssue.id}`)
              ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }, 20);
        }
      } else if (key === "a" && activeIssueId) {
        e.preventDefault();
        const curr = filteredErrors.find((err) => err.id === activeIssueId);
        if (curr) handleIssueDecision(curr.id, curr.status === "accepted" ? "pending" : "accepted");
      } else if (key === "r" && activeIssueId) {
        e.preventDefault();
        const curr = filteredErrors.find((err) => err.id === activeIssueId);
        if (curr) handleIssueDecision(curr.id, curr.status === "rejected" ? "pending" : "rejected");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredErrors, activeIssueId, rulesModalOpen, historyOpen]);

  if (!ast || !audit || !formattedAst) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f5f5f3] dark:bg-[#111610]">
        <Navbar />
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
          Loading audit workspace…
        </div>
      </div>
    );
  }

  const acceptedCount = audit.errors.filter((e) => e.status === "accepted").length;
  const openCritical = audit.errors.filter(
    (e) => e.severity === "critical" && e.status !== "accepted"
  ).length;
  const openWarning = audit.errors.filter(
    (e) => e.severity === "warning" && e.status !== "accepted"
  ).length;
  const openSuggestion = audit.errors.filter(
    (e) => e.severity === "suggestion" && e.status !== "accepted"
  ).length;
  const activeTargetId =
    audit.errors.find((e) => e.id === activeIssueId)?.target_id ?? null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f5f5f3] dark:bg-[#111610]">
      <Navbar />

      {/* WORKSPACE COMMAND BAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#182016]">
        <div className="flex min-w-0 items-center gap-3">
          <ScoreRing score={audit.score} size={42} stroke={3.5} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="max-w-[260px] truncate text-sm font-semibold text-slate-900 dark:text-slate-100 sm:max-w-[380px]">
                {ast.title}
              </h1>
              <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 lg:inline">
                {PAPER_TYPES[paperType].shortLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono">
                {acceptedCount}/{audit.errors.length} fixed
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Baseline {audit.baseline_score}% → {audit.score}%
              </span>
              {(styleSpec.pageLimit || styleSpec.wordBudget) && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                    Est. {estimatePageCount(formattedAst, styleSpec)}
                    {styleSpec.pageLimit ? `/${styleSpec.pageLimit}p` : "p"}
                    {styleSpec.wordBudget
                      ? ` · ${formattedAst.metadata.wordCount}/${styleSpec.wordBudget.toLocaleString()}w`
                      : ""}
                  </span>
                </>
              )}
              {crossrefNotice && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-[10px] text-indigo-700 dark:text-indigo-300">
                    {crossrefNotice}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* One-Click Style Switcher */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 dark:border-slate-700 dark:bg-slate-800">
            <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <select
              aria-label="Target style guide"
              value={styleSpec.id}
              onChange={(e) => handleStyleSwitch(e.target.value as StyleId)}
              className="max-w-[175px] cursor-pointer bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
            >
              {(Object.keys(STYLE_BY_GROUP) as Array<keyof typeof STYLE_BY_GROUP>).map((grp) => (
                <optgroup
                  key={grp}
                  label={STYLE_GROUP_LABELS[grp]}
                  className="dark:bg-slate-900"
                >
                  {STYLE_BY_GROUP[grp].map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                      className="dark:bg-slate-900 dark:text-slate-100"
                    >
                      {s.shortName}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label={STYLE_GROUP_LABELS.venue} className="dark:bg-slate-900">
                {VENUE_LIST.map((s) => (
                  <option key={s.id} value={s.id} className="dark:bg-slate-900 dark:text-slate-100">
                    {s.shortName} ({s.pageLimit}p)
                  </option>
                ))}
              </optgroup>
              {ruleSource.type === "custom_template" && (
                <option value="custom" className="dark:bg-slate-900 dark:text-slate-100">
                  {ruleSource.templateName || "Custom Template"}
                </option>
              )}
            </select>
          </div>

          {/* Local Multi-Draft History (IndexedDB) */}
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Open local draft history and snapshots (IndexedDB)"
          >
            <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">History</span>
          </button>

          {/* Inspect & Check Updated Rules */}
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Inspect active style rules and check for updated editions"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">Rules</span>
          </button>

          {/* Verify DOIs via Crossref */}
          <button
            type="button"
            disabled={isVerifyingCrossref}
            onClick={() => void handleVerifyCrossref()}
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:inline-flex"
            title="Verify DOIs, years, and retractions via live Crossref API"
          >
            {isVerifyingCrossref ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            )}
            Verify DOIs
          </button>

          {/* Auto-Fix All */}
          <button
            type="button"
            onClick={handleAutoFixAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Auto-Fix All
          </button>

          {acceptedCount > 0 && (
            <button
              type="button"
              onClick={handleResetDecisions}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              title="Reset all decisions to pending"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Export Dropdown */}
          <ExportMenu formattedAst={formattedAst} audit={audit} styleSpec={styleSpec} />
        </div>
      </div>

      {/* Mobile Tab Switch */}
      <div className="flex border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#182016] lg:hidden">
        <button
          onClick={() => setMobileTab("audit")}
          className={cn(
            "flex-1 py-2 text-xs font-semibold",
            mobileTab === "audit"
              ? "border-b-2 border-indigo-700 text-indigo-700 dark:border-indigo-400 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400"
          )}
        >
          Audit ({audit.errors.length})
        </button>
        <button
          onClick={() => setMobileTab("editor")}
          className={cn(
            "flex-1 py-2 text-xs font-semibold",
            mobileTab === "editor"
              ? "border-b-2 border-indigo-700 text-indigo-700 dark:border-indigo-400 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400"
          )}
        >
          Split Editor
        </button>
      </div>

      {/* MAIN BODY */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT: 3-LAYER DIAGNOSTIC SIDEBAR */}
        <aside
          style={{ ["--sidebar-w" as string]: `${sidebarWidth}px` }}
          className={cn(
            "flex w-full shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#182016] lg:w-[var(--sidebar-w)]",
            mobileTab === "editor" && "hidden lg:flex"
          )}
        >
          {/* Layer score pills */}
          <div className="border-b border-slate-100 p-3 dark:border-slate-800">
            <div className="grid grid-cols-3 gap-2">
              {[
                { layer: 1 as const, label: "L1 Format", score: audit.layer_scores.layer1 },
                { layer: 2 as const, label: "L2 Citations", score: audit.layer_scores.layer2 },
                { layer: 3 as const, label: "L3 Structure", score: audit.layer_scores.layer3 },
              ].map((l) => (
                <button
                  key={l.layer}
                  type="button"
                  onClick={() => setLayerFilter(layerFilter === l.layer ? "all" : l.layer)}
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-left transition",
                    layerFilter === l.layer
                      ? "border-indigo-400 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/15"
                      : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {l.label}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-[11px] font-bold",
                        l.score >= 85
                          ? "text-emerald-700 dark:text-emerald-400"
                          : l.score >= 65
                            ? "text-indigo-700 dark:text-indigo-400"
                            : "text-rose-700 dark:text-rose-400"
                      )}
                    >
                      {l.score}%
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        l.score >= 85
                          ? "bg-emerald-500"
                          : l.score >= 65
                            ? "bg-indigo-500"
                            : "bg-rose-500"
                      )}
                      style={{ width: `${l.score}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>

            {/* Search + Severity filters */}
            <div className="mt-2.5 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter rules, DOIs, sections…"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-950"
                />
              </div>
              {layerFilter !== "all" && (
                <button
                  onClick={() => setLayerFilter("all")}
                  className="rounded-md bg-slate-100 px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  All
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All", count: audit.errors.length },
                  { id: "critical", label: "Critical", count: openCritical },
                  { id: "warning", label: "Warning", count: openWarning },
                  { id: "suggestion", label: "Suggestion", count: openSuggestion },
                ] as const
              ).map((sev) => (
                <button
                  key={sev.id}
                  onClick={() => setSeverityFilter(sev.id)}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition",
                    severityFilter === sev.id
                      ? "border-slate-900 bg-slate-900 text-white dark:border-indigo-500 dark:bg-indigo-500 dark:text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  )}
                >
                  {sev.label} <span className="font-mono opacity-80">{sev.count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Citation safety + opt-in deep prose check banner */}
          <div className="space-y-1.5 border-b border-slate-100 bg-indigo-50/40 px-3 py-2 text-[10.5px] text-indigo-800 dark:border-slate-800 dark:bg-indigo-500/10 dark:text-indigo-300">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Lock className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                {audit.engine === "llm-live" ? "Local + cloud L3" : "Local rules only"} · {ast.lockedTerms.length} terms locked
              </span>
              <button
                type="button"
                disabled={isRunningDeepCheck}
                onClick={() => void handleRunDeepProseCheck()}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-indigo-200 bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-500/40 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
                title="Opt-in cloud Layer 3 prose check (requires API key in .env.local)"
              >
                {isRunningDeepCheck ? (
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                ) : null}
                Run deep prose check
              </button>
            </div>
            {(deepCheckNotice || audit.deep_check_message) && (
              <p className="font-mono text-[9.5px] leading-snug text-slate-600 dark:text-slate-300">
                {deepCheckNotice ?? audit.deep_check_message}
              </p>
            )}
          </div>

          {/* Violation Cards List */}
          <div className="pane-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
            {filteredErrors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
                No issues match this filter.
              </div>
            ) : (
              filteredErrors.map((err) => {
                const isSelected = activeIssueId === err.id;
                const SevIcon =
                  err.severity === "critical"
                    ? AlertCircle
                    : err.severity === "warning"
                      ? AlertTriangle
                      : Info;
                return (
                  <div
                    key={err.id}
                    id={`card-${err.id}`}
                    onClick={() => handleSelectIssue(err.id)}
                    className={cn(
                      "cursor-pointer rounded-xl border p-3 transition",
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-200 dark:border-indigo-500/70 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                        : err.status === "accepted"
                          ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                          : err.status === "rejected"
                            ? "border-slate-200 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-900/40"
                            : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                            err.severity === "critical"
                              ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
                              : err.severity === "warning"
                                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                                : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30"
                          )}
                        >
                          <SevIcon className="h-2.5 w-2.5" />
                          {err.rule}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          L{err.layer}
                        </span>
                        {err.citation_safe_locked && (
                          <Lock
                            className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
                            aria-label="Citation-safe locked"
                          />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        {err.section}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {err.rule_title}
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {err.reason}
                    </p>

                    {/* Mini Diff */}
                    <div className="mt-2 space-y-1 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2 font-mono text-[10.5px] dark:border-slate-800 dark:bg-slate-950/70">
                      <div className="flex items-start gap-1.5 text-rose-700 dark:text-rose-400">
                        <span className="select-none font-bold">-</span>
                        <span className="break-words line-through opacity-90">
                          {err.original_snippet}
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-emerald-800 dark:text-emerald-400">
                        <span className="select-none font-bold">+</span>
                        <span className="break-words">{err.fixed_snippet}</span>
                      </div>
                    </div>

                    {/* Accept / Reject Controls */}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleIssueDecision(
                              err.id,
                              err.status === "accepted" ? "pending" : "accepted"
                            );
                          }}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
                            err.status === "accepted"
                              ? "bg-emerald-600 text-white dark:bg-emerald-500"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                          )}
                        >
                          <Check className="h-3 w-3" />
                          {err.status === "accepted" ? "Accepted" : "Accept"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleIssueDecision(
                              err.id,
                              err.status === "rejected" ? "pending" : "rejected"
                            );
                          }}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
                            err.status === "rejected"
                              ? "bg-slate-700 text-white dark:bg-slate-600"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          )}
                        >
                          <X className="h-3 w-3" />
                          {err.status === "rejected" ? "Rejected" : "Reject"}
                        </button>
                      </div>
                      {err.status === "pending" && (
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                          pending
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Resize Handle: Sidebar <-> Editor */}
        <div
          onPointerDown={startSidebarResize}
          title="Drag to resize audit sidebar"
          className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-transparent transition hover:bg-indigo-200/70 dark:hover:bg-indigo-500/30 lg:flex"
        >
          <div className="h-8 w-0.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* RIGHT: SPLIT-SCREEN DIFF EDITOR */}
        <section
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden",
            mobileTab === "audit" && "hidden lg:flex"
          )}
        >
          {/* Editor Sub-bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-1.5 dark:border-slate-800 dark:bg-[#182016]">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: "split", label: "Split Diff" },
                  { id: "original", label: "Original" },
                  { id: "formatted", label: "Formatted Preview" },
                  { id: "json", label: "AST JSON" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  onClick={() => setEditorView(v.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                    editorView === v.id
                      ? "bg-slate-900 text-white dark:bg-indigo-500 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span
                className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 xl:inline-flex"
                title="Keyboard shortcuts"
              >
                J/K step · A accept · R reject
              </span>
              <button
                type="button"
                onClick={togglePaperMode}
                title="Toggle warm white manuscript paper in dark mode"
                className={cn(
                  "hidden items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition sm:inline-flex",
                  paperMode === "light"
                    ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                <SunMedium className="h-3 w-3" />
                {paperMode === "light" ? "Paper: Light" : "Paper: Auto"}
              </button>
              {editorView === "json" && (
                <button
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Copy className="h-3 w-3" />
                  {copiedJson ? "Copied!" : "Copy JSON"}
                </button>
              )}
            </div>
          </div>

          {/* Panes */}
          <div className="min-h-0 flex-1 overflow-hidden">
            {editorView === "split" && (
              <div
                ref={splitContainerRef}
                className="flex h-full min-h-0 flex-col lg:flex-row"
              >
                <div
                  style={{ ["--split-pct" as string]: `${splitPct}%` }}
                  className="min-h-0 flex-1 overflow-hidden border-b border-slate-200 dark:border-slate-800 lg:w-[var(--split-pct)] lg:flex-none lg:border-b-0"
                >
                  <OriginalDraftPane
                    ast={ast}
                    errors={audit.errors}
                    activeIssueId={activeIssueId}
                    onSelectIssue={handleSelectIssue}
                  />
                </div>
                <div
                  onPointerDown={startSplitResize}
                  title="Drag to resize Original and Formatted panes"
                  className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-slate-100 transition hover:bg-indigo-200/80 dark:bg-slate-900 dark:hover:bg-indigo-500/30 lg:flex"
                >
                  <div className="h-10 w-0.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                </div>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <FormattedPreviewPane
                    ast={formattedAst}
                    styleSpec={styleSpec}
                    activeTargetId={activeTargetId}
                    paperMode={paperMode}
                    onEdit={inlineEditHandlers}
                  />
                </div>
              </div>
            )}

            {editorView === "original" && (
              <OriginalDraftPane
                ast={ast}
                errors={audit.errors}
                activeIssueId={activeIssueId}
                onSelectIssue={handleSelectIssue}
              />
            )}

            {editorView === "formatted" && (
              <FormattedPreviewPane
                ast={formattedAst}
                styleSpec={styleSpec}
                activeTargetId={activeTargetId}
                paperMode={paperMode}
                onEdit={inlineEditHandlers}
              />
            )}

            {editorView === "json" && (
              <div className="pane-scroll h-full overflow-y-auto bg-slate-950 p-5 text-slate-100">
                <div className="mb-3 flex items-center gap-2 font-mono text-[11px] text-emerald-400">
                  <FileCode2 className="h-4 w-4" />
                  <span>
                    Structured Audit JSON Payload (`score`, `summary`, `errors`, `updated_ast`)
                  </span>
                </div>
                <pre className="whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-indigo-100/90">
                  {JSON.stringify(
                    {
                      score: audit.score,
                      baseline_score: audit.baseline_score,
                      summary: audit.summary,
                      style_id: audit.style_id,
                      paper_type: audit.paper_type,
                      engine: audit.engine,
                      layer_scores: audit.layer_scores,
                      errors: audit.errors,
                      updated_ast: formattedAst,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
            )}
          </div>
        </section>
      </div>

      <RuleInspectorModal
        open={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        styleSpec={styleSpec}
        baseStyleSpec={resolveStyleSpec(styleSpec.id, undefined, ruleSource.templateName)}
        onApplyOverrides={handleApplyRuleOverrides}
        onSelectStyle={(nextId) => {
          handleStyleSwitch(nextId);
          setDeepCheckNotice(`Switched to ${resolveStyleSpec(nextId).shortName} and re-audited.`);
        }}
        onReaudit={() => {
          applyEditedAst(ast);
          setDeepCheckNotice(`Rules checked and manuscript re-audited at ${new Date().toLocaleTimeString()}.`);
        }}
      />

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        currentState={{
          ast,
          audit,
          ruleSource,
          paperType,
          styleSpec,
          savedAt: new Date().toISOString(),
        }}
        onLoadSnapshot={handleLoadSnapshot}
      />
    </div>
  );
}
