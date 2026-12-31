"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCode2,
  FileText,
  FileUp,
  Library,
  Loader2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { RuleInspectorModal } from "@/components/RuleInspectorModal";
import {
  CORE_STYLE_LIST,
  PAPER_TYPE_LIST,
  STYLE_GROUP_LABELS,
  VENUE_LIST,
  resolveStyleSpec,
} from "@/lib/styles";
import { SAMPLE_PAPERS } from "@/lib/sample-papers";
import { extractBasicTextFromPdfBytes, parseRawTextToAST } from "@/lib/parser";
import { extractTextFromPdfFile } from "@/lib/pdf-extractor";
import { deduplicateReferences, parseBibTex, parseRis } from "@/lib/bibtex";
import { runDeterministicAudit } from "@/lib/audit-engine";
import { saveWorkspaceState } from "@/lib/storage";
import {
  AuditResponse,
  DocumentAST,
  PaperType,
  RuleSource,
  StyleGroup,
  StyleId,
  StyleRuleSpec,
} from "@/lib/types";
import { cn, countWords } from "@/lib/utils";

type UploadTab = "upload" | "paste" | "samples";

export default function StudioPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bibInputRef = useRef<HTMLInputElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<UploadTab>("upload");
  const [pastedText, setPastedText] = useState("");
  const [ast, setAst] = useState<DocumentAST | null>(SAMPLE_PAPERS[0].ast);
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [isParsing, setIsParsing] = useState(false);

  // Ruleset Studio state
  const [ruleMode, setRuleMode] = useState<"preset" | "venue" | "custom_template">("preset");
  const [styleId, setStyleId] = useState<StyleId>("apa7");
  const [styleFamily, setStyleFamily] = useState<Exclude<StyleGroup, "venue"> | "all">("all");
  const [styleSearch, setStyleSearch] = useState("");
  const [paperType, setPaperType] = useState<PaperType>("imrad");

  // Custom .docx template state
  const [templateName, setTemplateName] = useState<string>("");
  const [templateRules, setTemplateRules] = useState<Partial<StyleRuleSpec> | null>(null);
  const [templateSummary, setTemplateSummary] = useState<string[]>([]);
  const [isExtractingTemplate, setIsExtractingTemplate] = useState(false);

  const [isAuditing, setIsAuditing] = useState(false);
  const [deepProseCheck, setDeepProseCheck] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  async function handleManuscriptFile(file: File) {
    setErrorMsg(null);
    setIsParsing(true);
    setUploadStatus(`Parsing ${file.name}...`);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "docx") {
        const buffer = await file.arrayBuffer();
        const mammoth = await import("mammoth");
        const result = await mammoth.extractRawText({ arrayBuffer: buffer });

        // Extract real .docx metadata via JSZip for Layer 1 accuracy
        const JSZip = (await import("jszip")).default;
        const zip = await JSZip.loadAsync(buffer);
        const stylesXml = await zip.file("word/styles.xml")?.async("string");
        const docXml = await zip.file("word/document.xml")?.async("string");

        const detectedMeta: Partial<DocumentAST["metadata"]> = {};
        if (stylesXml) {
          const fm = stylesXml.match(/<w:rFonts[^>]*w:ascii="([^"]+)"/);
          if (fm) detectedMeta.fontFamily = fm[1];
          const szm = stylesXml.match(/<w:sz\s+w:val="(\d+)"/);
          if (szm) detectedMeta.fontSizePt = Number((Number(szm[1]) / 2).toFixed(1));
          const lm = stylesXml.match(/<w:spacing[^>]*w:line="(\d+)"/);
          if (lm) {
            const ratio = Number((Number(lm[1]) / 240).toFixed(2));
            if (ratio >= 0.9 && ratio <= 3) detectedMeta.lineSpacing = ratio;
          }
        }
        if (docXml) {
          const pgMar = docXml.match(/<w:pgMar[^>]+>/);
          if (pgMar) {
            const tw = (a: string) => {
              const m = pgMar[0].match(new RegExp(`w:${a}="(\\d+)"`));
              return m ? Number((Number(m[1]) / 1440).toFixed(2)) : 1;
            };
            detectedMeta.marginInches = {
              top: tw("top"),
              right: tw("right"),
              bottom: tw("bottom"),
              left: tw("left"),
            };
          }
        }

        const parsed = parseRawTextToAST(result.value, {
          filename: file.name,
          sourceFormat: "docx",
          detectedMeta,
        });
        setAst(parsed);
        setUploadStatus(`Parsed ${file.name} (${countWords(result.value)} words) → AST ready`);
      } else if (ext === "tex" || ext === "txt" || ext === "md") {
        const text = await file.text();
        const parsed = parseRawTextToAST(text, {
          filename: file.name,
          sourceFormat: ext === "tex" ? "tex" : "paste",
        });
        setAst(parsed);
        setUploadStatus(`Parsed ${file.name} → AST ready (${parsed.sections.length} sections)`);
      } else if (ext === "bib" || ext === "ris") {
        await handleBibliographyFile(file);
        return;
      } else if (ext === "pdf") {
        const buffer = await file.arrayBuffer();
        const fallbackBuffer = buffer.slice(0);
        let extracted = "";
        let pageNote = "";
        try {
          const pdfRes = await extractTextFromPdfFile(buffer);
          extracted = pdfRes.text;
          const colInfo =
            pdfRes.twoColumnPages > 0
              ? `, ${pdfRes.twoColumnPages} two-column ${pdfRes.twoColumnPages === 1 ? "page" : "pages"} re-ordered`
              : "";
          pageNote = ` (${pdfRes.extractedPages}/${pdfRes.pageCount} pages${colInfo})`;
        } catch (err) {
          console.warn("pdf.js extraction failed, falling back to basic byte scan:", err);
          extracted = extractBasicTextFromPdfBytes(fallbackBuffer);
        }

        if (extracted.trim().length > 80) {
          const parsed = parseRawTextToAST(extracted, {
            filename: file.name,
            sourceFormat: "pdf",
          });
          setAst(parsed);
          setUploadStatus(
            `Extracted ${countWords(extracted)} words from ${file.name}${pageNote} into AST`
          );
        } else {
          const fallback = {
            ...SAMPLE_PAPERS[0].ast,
            id: `ast-pdf-${Date.now()}`,
            metadata: {
              ...SAMPLE_PAPERS[0].ast.metadata,
              sourceFilename: file.name,
              sourceFormat: "pdf" as const,
            },
          };
          setAst(fallback);
          setUploadStatus(
            `No text layer found in ${file.name} (likely scanned PDF). Using preview AST; paste raw text or upload .docx/.tex.`
          );
        }
      } else {
        setErrorMsg("Unsupported file type. Please upload .docx, .pdf, .tex, .bib, or .ris.");
      }
    } catch (err) {
      setErrorMsg(
        `Could not parse ${file.name}: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setIsParsing(false);
    }
  }

  async function handleBibliographyFile(file: File) {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const text = await file.text();
      const ext = file.name.split(".").pop()?.toLowerCase();
      const imported = ext === "ris" ? parseRis(text) : parseBibTex(text);
      if (imported.length === 0) {
        setErrorMsg(`No valid ${ext?.toUpperCase()} entries found in ${file.name}.`);
        return;
      }
      setAst((prev) => {
        const base = prev ?? SAMPLE_PAPERS[0].ast;
        const { refs, removedCount } = deduplicateReferences([...base.references, ...imported]);
        setUploadStatus(
          `Imported ${imported.length} refs from ${file.name}${removedCount > 0 ? ` (${removedCount} duplicates removed)` : ""}`
        );
        return { ...base, references: refs };
      });
    } catch (err) {
      setErrorMsg(
        `Could not parse ${file.name}: ${err instanceof Error ? err.message : "Invalid bibliography file"}`
      );
    } finally {
      setIsParsing(false);
    }
  }

  async function handleTemplateFile(file: File) {
    setErrorMsg(null);
    setIsExtractingTemplate(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/template", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Template extraction failed");
      setTemplateName(data.templateName);
      setTemplateRules(data.rules);
      setTemplateSummary(data.summary ?? []);
      setRuleMode("custom_template");
      setStyleId("custom");
    } catch (err) {
      setErrorMsg(
        `Template extraction failed: ${err instanceof Error ? err.message : "Upload a valid .docx"}`
      );
    } finally {
      setIsExtractingTemplate(false);
    }
  }

  function handleUsePastedText() {
    if (pastedText.trim().length < 40) {
      setErrorMsg("Paste at least a few sentences (title, abstract, or body) to parse.");
      return;
    }
    setErrorMsg(null);
    const parsed = parseRawTextToAST(pastedText, {
      filename: "pasted_manuscript.txt",
      sourceFormat: "paste",
    });
    setAst(parsed);
    setUploadStatus(`Parsed pasted manuscript (${parsed.metadata.wordCount} words) → AST ready`);
  }

  function handleSelectSample(sampleId: string) {
    const sample = SAMPLE_PAPERS.find((s) => s.id === sampleId);
    if (!sample) return;
    setAst(sample.ast);
    setStyleId(sample.defaultStyle);
    setPaperType(sample.defaultPaperType);
    setRuleMode("preset");
    setUploadStatus(`Loaded sample: ${sample.label}`);
    setErrorMsg(null);
  }

  async function handleRunAudit() {
    let activeAst = ast;
    if (tab === "paste" && pastedText.trim().length >= 40) {
      activeAst = parseRawTextToAST(pastedText, {
        filename: "pasted_manuscript.txt",
        sourceFormat: "paste",
      });
      setAst(activeAst);
    }

    if (!activeAst) {
      setErrorMsg("Please upload a paper, paste text, or pick a sample manuscript first.");
      return;
    }

    setErrorMsg(null);
    setIsAuditing(true);
    try {
      const effectiveStyleId: StyleId =
        ruleMode === "custom_template" ? "custom" : styleId === "custom" ? "apa7" : styleId;
      const activeOverrides = templateRules ?? undefined;
      const ruleSource: RuleSource =
        ruleMode === "custom_template" && templateRules
          ? {
              type: "custom_template",
              styleId: "custom",
              templateName: templateName || "Custom University Template",
              extractedAt: new Date().toISOString(),
              customOverrides: templateRules,
            }
          : {
              type: "preset",
              styleId: effectiveStyleId,
              customOverrides: activeOverrides,
            };

      const styleSpec = resolveStyleSpec(
        effectiveStyleId,
        ruleSource.customOverrides,
        ruleSource.templateName
      );

      let audit: AuditResponse;
      if (deepProseCheck) {
        // Explicit opt-in: call /api/audit with deepProseCheck=true
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ast: activeAst,
            styleId: effectiveStyleId,
            paperType,
            ruleSource,
            deepProseCheck: true,
          }),
        });
        audit = (await res.json()) as AuditResponse;
        if (!res.ok) throw new Error((audit as unknown as { error?: string }).error || "Audit failed");
      } else {
        // Default: 100% local rule-based audit in the browser (zero cloud requests)
        audit = runDeterministicAudit(activeAst, styleSpec, paperType, ruleSource);
      }

      saveWorkspaceState({
        ast: activeAst,
        audit,
        ruleSource,
        paperType,
        styleSpec,
        savedAt: new Date().toISOString(),
      });

      router.push("/workspace");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not run audit.");
      setIsAuditing(false);
    }
  }

  const astStats = ast
    ? [
        { label: "Title", value: ast.title ? "1" : "0" },
        { label: "Abstract", value: `${countWords(ast.abstract)}w` },
        { label: "Sections", value: String(ast.sections.length) },
        {
          label: "Tables/Figs",
          value: String(
            ast.sections.reduce(
              (acc, s) => acc + s.blocks.filter((b) => b.type === "table" || b.type === "figure").length,
              0
            )
          ),
        },
        { label: "Citations", value: String(ast.citations.length) },
        { label: "References", value: String(ast.references.length) },
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#f5f5f3] dark:bg-[#111610]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
        {/* Page Heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Upload &amp; Ruleset Studio
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Configure your manuscript audit
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Every draft parses into a structured JSON AST before auditing. Free, no paywall, no model training.
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            All 3 diagnostic layers unlocked free
          </div>
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT: Step 1 Upload / Paste / Samples */}
          <div className="space-y-6 lg:col-span-7">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    1
                  </span>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Manuscript Source
                  </h2>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  {(
                    [
                      { id: "upload", label: "Upload File" },
                      { id: "paste", label: "Paste Text" },
                      { id: "samples", label: "Sample Papers" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                        tab === t.id
                          ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white"
                          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5">
                {tab === "upload" && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) void handleManuscriptFile(f);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition",
                      isDragging
                        ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15"
                        : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10"
                    )}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".docx,.pdf,.tex,.txt,.md,.bib,.ris"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleManuscriptFile(f);
                      }}
                    />
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-indigo-400 dark:ring-slate-700">
                      {isParsing ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <UploadCloud className="h-5 w-5" />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Drop your draft here, or click to browse
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Supports <code className="font-mono text-slate-700 dark:text-indigo-300">.docx</code>,{" "}
                      <code className="font-mono text-slate-700 dark:text-indigo-300">.pdf</code>,{" "}
                      <code className="font-mono text-slate-700 dark:text-indigo-300">.tex</code>, plus{" "}
                      <code className="font-mono text-slate-700 dark:text-indigo-300">.bib</code> /{" "}
                      <code className="font-mono text-slate-700 dark:text-indigo-300">.ris</code> references
                    </p>
                  </div>
                )}

                {tab === "paste" && (
                  <div className="space-y-3">
                    <textarea
                      rows={8}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder={`Paste your manuscript here...\n\nExample:\nTitle of My Research Paper\nAuthor One, Author Two\n\nAbstract\nThis study evaluates...\n\nIntroduction\nRecent work shows lots of doctors basically trust automated outputs (Lewis et al., 2020).\n\nReferences\nLewis, P., et al. (2020). Retrieval-augmented generation. NeurIPS.`}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-950 dark:focus:ring-indigo-500/20"
                    />
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                        {countWords(pastedText)} words pasted
                      </span>
                      <button
                        type="button"
                        onClick={handleUsePastedText}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                      >
                        <FileCode2 className="h-3.5 w-3.5" />
                        Parse into AST
                      </button>
                    </div>
                  </div>
                )}

                {tab === "samples" && (
                  <div className="grid gap-3">
                    {SAMPLE_PAPERS.map((sample) => {
                      const active = ast?.id === sample.ast.id;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleSelectSample(sample.id)}
                          className={cn(
                            "flex items-start justify-between gap-4 rounded-xl border p-4 text-left transition",
                            active
                              ? "border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-200 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                          )}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {sample.label}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {sample.description}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
                            {sample.defaultStyle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Active AST Preview Strip */}
                {ast && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {ast.metadata.sourceFilename}
                        </span>
                        <span className="hidden rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700 sm:inline">
                          {ast.metadata.fontFamily} {ast.metadata.fontSizePt}pt · {ast.metadata.lineSpacing}×
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          ref={bibInputRef}
                          type="file"
                          accept=".bib,.ris"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleBibliographyFile(f);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => bibInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
                        >
                          <Library className="h-3 w-3" />
                          Attach .bib / .ris
                        </button>
                        {uploadStatus && (
                          <span className="max-w-[200px] truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400" title={uploadStatus}>
                            {uploadStatus}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {astStats.map((st) => (
                        <div
                          key={st.label}
                          className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-center dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                            {st.value}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {st.label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Step 3 Paper Type Selector */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  3
                </span>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Paper Type (Layer 3 Rules)
                </h2>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {PAPER_TYPE_LIST.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setPaperType(pt.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      paperType === pt.id
                        ? "border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-200 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-slate-600"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {pt.shortLabel}
                      </span>
                      <BookOpen className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {pt.requiredSections.length} required sections
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT: Step 2 Rule Source (Style Preset OR Custom Template .docx) */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    2
                  </span>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Rule Source
                  </h2>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setRuleMode("preset");
                      if (styleId === "custom" || VENUE_LIST.some((v) => v.id === styleId)) {
                        setStyleId("apa7");
                      }
                    }}
                    className={cn(
                      "rounded-md px-2 py-1 text-[11px] font-medium transition",
                      ruleMode === "preset"
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    )}
                  >
                    Styles ({CORE_STYLE_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRuleMode("venue");
                      if (!VENUE_LIST.some((v) => v.id === styleId)) {
                        setStyleId("neurips");
                      }
                    }}
                    className={cn(
                      "rounded-md px-2 py-1 text-[11px] font-medium transition",
                      ruleMode === "venue"
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    )}
                  >
                    Venues ({VENUE_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuleMode("custom_template")}
                    className={cn(
                      "rounded-md px-2 py-1 text-[11px] font-medium transition",
                      ruleMode === "custom_template"
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    )}
                  >
                    Template
                  </button>
                </div>
              </div>

              {ruleMode === "preset" || ruleMode === "venue" ? (
                <div className="space-y-3">
                  {ruleMode === "preset" && (
                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={styleSearch}
                          onChange={(e) => setStyleSearch(e.target.value)}
                          placeholder="Search 32 styles (APA, Bluebook, ACS, OSCOLA...)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "all", label: "All" },
                            { id: "author-date", label: "Author-Date" },
                            { id: "author-page", label: "Author-Page" },
                            { id: "medical", label: "Medical" },
                            { id: "stem", label: "STEM" },
                            { id: "humanities-law", label: "Law & Humanities" },
                          ] as const
                        ).map((grp) => (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => setStyleFamily(grp.id)}
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-medium transition",
                              styleFamily === grp.id
                                ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            )}
                          >
                            {grp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pane-scroll grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {(ruleMode === "venue"
                      ? VENUE_LIST
                      : CORE_STYLE_LIST.filter((s) => {
                          if (styleFamily !== "all" && s.styleGroup !== styleFamily) return false;
                          if (styleSearch.trim()) {
                            const q = styleSearch.toLowerCase();
                            return (
                              s.name.toLowerCase().includes(q) ||
                              s.shortName.toLowerCase().includes(q) ||
                              s.discipline.toLowerCase().includes(q) ||
                              s.badge.toLowerCase().includes(q)
                            );
                          }
                          return true;
                        })
                    ).map((s) => {
                      const active = styleId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setStyleId(s.id)}
                          className={cn(
                            "rounded-xl border p-2.5 text-left transition",
                            active
                              ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-200 dark:border-indigo-500/70 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                              : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-slate-600"
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                              {s.shortName}
                            </span>
                            <span className="shrink-0 font-mono text-[9.5px] font-medium text-indigo-700 dark:text-indigo-400">
                              {s.pageLimit ? `${s.pageLimit}p` : s.columns === 2 ? "2-col" : s.pageSize}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[9.5px] text-slate-500 dark:text-slate-400">
                            {s.wordBudget
                              ? `${(s.wordBudget / 1000).toFixed(1).replace(/\.0$/, "")}k w · ${s.columns === 2 ? "2-col" : "1-col"}`
                              : `${STYLE_GROUP_LABELS[s.styleGroup ?? "author-date"].split(" ")[0]} · ${s.citationFormat === "numeric-superscript" ? "sup" : s.citationFormat === "numeric-bracket" ? "[1]" : s.citationFormat === "author-page" ? "A-P" : "A-D"}`}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                            {s.discipline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div
                    onClick={() => templateInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-7 text-center transition hover:border-indigo-400 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:hover:border-indigo-400"
                  >
                    <input
                      ref={templateInputRef}
                      type="file"
                      accept=".docx"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleTemplateFile(f);
                      }}
                    />
                    {isExtractingTemplate ? (
                      <Loader2 className="mb-2 h-6 w-6 animate-spin text-indigo-700 dark:text-indigo-400" />
                    ) : (
                      <FileUp className="mb-2 h-6 w-6 text-indigo-700 dark:text-indigo-400" />
                    )}
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Upload University / Journal Template <code className="font-mono">.docx</code>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Extracts exact OOXML margins, page size, columns, font, size &amp; line spacing.
                    </p>
                  </div>

                  {templateSummary.length > 0 && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        Extracted from {templateName}.docx
                      </p>
                      <ul className="space-y-1 font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                        {templateSummary.map((line) => (
                          <li key={line}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Check Updated Rules bar */}
              <button
                type="button"
                onClick={() => setRulesModalOpen(true)}
                className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-[11px] transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-indigo-500/50"
              >
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Check updated rules
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {resolveStyleSpec(
                    ruleMode === "custom_template" ? "custom" : styleId,
                    templateRules ?? undefined,
                    templateName
                  ).edition}
                </span>
              </button>

              {/* Opt-in cloud check toggle (OFF by default) */}
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left dark:border-slate-800 dark:bg-slate-950/60">
                <input
                  type="checkbox"
                  checked={deepProseCheck}
                  onChange={(e) => setDeepProseCheck(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                />
                <span>
                  <span className="block text-[11.5px] font-semibold text-slate-800 dark:text-slate-200">
                    Run deep prose check (optional cloud Layer 3)
                  </span>
                  <span className="block text-[10.5px] text-slate-500 dark:text-slate-400">
                    Off by default. Default audit stays 100% local and rule-based. Requires an API key in <code className="font-mono">.env.local</code>.
                  </span>
                </span>
              </label>

              {/* Run Audit CTA */}
              <button
                type="button"
                disabled={isAuditing || isParsing}
                onClick={handleRunAudit}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Running 3-Layer Diagnostic Audit…
                  </>
                ) : (
                  <>
                    Run 3-Layer Audit
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
              <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
                100% Free · No login required · Citations &amp; technical terms locked
              </p>
            </section>
          </div>
        </div>
      </main>

      <RuleInspectorModal
        open={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        styleSpec={resolveStyleSpec(
          ruleMode === "custom_template" ? "custom" : styleId,
          templateRules ?? undefined,
          templateName
        )}
        baseStyleSpec={resolveStyleSpec(
          ruleMode === "custom_template" ? "custom" : styleId,
          undefined,
          templateName
        )}
        onApplyOverrides={(overrides) => setTemplateRules(overrides ?? null)}
        onSelectStyle={(nextId) => {
          setStyleId(nextId);
          setTemplateRules(null);
          setRuleMode(VENUE_LIST.some((v) => v.id === nextId) ? "venue" : "preset");
        }}
      />
    </div>
  );
}
