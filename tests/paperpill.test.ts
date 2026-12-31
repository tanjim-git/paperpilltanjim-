import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { Packer } from "docx";
import {
  applyAuditFixes,
  computeComplianceScores,
  estimatePageCount,
  orderReferencesAndCitations,
  runDeterministicAudit,
} from "../src/lib/audit-engine";
import { reconstructPageLines } from "../src/lib/pdf-extractor";
import { parseInlineItalicSegments } from "../src/lib/utils";
import { parseRawTextToAST } from "../src/lib/parser";
import { getAllRuleUpdates, getRuleUpdateForStyle } from "../src/lib/rule-updates";
import {
  STYLE_GUIDES,
  formatHeadingLabel,
  formatReferenceEntry,
} from "../src/lib/styles";
import { SAMPLE_PAPERS } from "../src/lib/sample-papers";
import {
  buildCleanDocxDocument,
  buildTrackedChangesDocxDocument,
} from "../src/lib/exporters";
import {
  deduplicateReferences,
  parseBibTex,
  parseRis,
} from "../src/lib/bibtex";

test("multi-citation conversion formats combined APA citations into IEEE [1], [2]", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const ieee = STYLE_GUIDES.ieee;
  const audit = runDeterministicAudit(sample.ast, ieee, "imrad", {
    type: "preset",
    styleId: "ieee",
  });

  const accepted = audit.errors.map((e) =>
    e.meta_fix?.kind === "citation_style" ? { ...e, status: "accepted" as const } : e
  );
  const updated = applyAuditFixes(sample.ast, accepted, ieee, true);
  const introText = updated.sections[0].blocks[0].text;

  assert.ok(
    introText.includes("[1], [2]"),
    `Expected "[1], [2]" in converted IEEE intro, got: ${introText}`
  );
  assert.ok(!introText.includes("Vaswani et al., 2017; Lewis et al., 2020"));
});

test("Roman-numeral and decimal heading numbering ignore H2/H3 subsections", () => {
  const ieee = STYLE_GUIDES.ieee;
  const neurips = STYLE_GUIDES.neurips;
  const sections = [
    { heading: "Introduction", level: 1 },
    { heading: "Methods", level: 1 },
    { heading: "Thresholds", level: 2 },
    { heading: "Results", level: 1 },
    { heading: "Discussion", level: 1 },
  ];

  let h1Counter = 0;
  const romanOut = sections.map((sec) => {
    const idx = sec.level === 1 ? h1Counter++ : Math.max(0, h1Counter - 1);
    return formatHeadingLabel(sec.heading, idx, sec.level, ieee);
  });

  assert.deepEqual(romanOut, [
    "I. INTRODUCTION",
    "II. METHODS",
    "Thresholds",
    "III. RESULTS",
    "IV. DISCUSSION",
  ]);

  let decCounter = 0;
  const decOut = sections
    .filter((s) => s.level === 1)
    .map((sec) => formatHeadingLabel(sec.heading, decCounter++, sec.level, neurips));
  assert.deepEqual(decOut, [
    "1. Introduction",
    "2. Methods",
    "3. Results",
    "4. Discussion",
  ]);
});

test("cross-reference checks flag dangling Figure 2 and unreferenced Table 1/Figure 1", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const audit = runDeterministicAudit(sample.ast, STYLE_GUIDES.apa7, "imrad", {
    type: "preset",
    styleId: "apa7",
  });

  const xref = audit.errors.find((e) => e.rule.endsWith("L1-XREF"));
  assert.ok(xref, "Expected dangling Figure 2 cross-reference error");
  assert.equal(xref.severity, "critical");
  assert.ok(xref.original_snippet.includes("Figure 2"));

  const unrefs = audit.errors
    .filter((e) => e.rule.endsWith("L1-UNREF"))
    .map((e) => e.original_snippet)
    .join(" | ");
  assert.ok(unrefs.includes("Table 1"), "Expected Table 1 unreferenced warning");
  assert.ok(unrefs.includes("Figure 1"), "Expected Figure 1 unreferenced warning");
});

test("acronym check flags undefined RAG and trims duplicate EHR definition cleanly", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const audit = runDeterministicAudit(sample.ast, STYLE_GUIDES.apa7, "imrad", {
    type: "preset",
    styleId: "apa7",
  });

  const undefinedRag = audit.errors.find(
    (e) => e.rule.endsWith("L3-ACRONYM") && e.original_snippet === "RAG"
  );
  assert.ok(undefinedRag, "Expected RAG undefined acronym warning");

  const dupEhr = audit.errors.find(
    (e) => e.rule.endsWith("L3-ACRDUP") && e.fixed_snippet === "EHR"
  );
  assert.ok(dupEhr, "Expected duplicate EHR acronym suggestion");
  assert.equal(
    dupEhr.original_snippet,
    "electronic health record (EHR)",
    "Duplicate acronym match must not swallow preceding prose words"
  );
});

test("statistical notation checks enforce APA omit vs Nature require leading zeros", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;

  const apaAudit = runDeterministicAudit(sample.ast, STYLE_GUIDES.apa7, "imrad", {
    type: "preset",
    styleId: "apa7",
  });
  const apaStat0 = apaAudit.errors.find((e) => e.rule === "APA-L1-STAT0");
  assert.ok(apaStat0, "Expected APA leading-zero omission flag on r = 0.78");
  assert.equal(apaStat0.fixed_snippet, "r = .78");
  assert.ok(
    apaAudit.errors.some((e) => e.rule === "APA-L1-STATIT"),
    "Expected APA italicized stat symbol flag"
  );

  const natureAudit = runDeterministicAudit(sample.ast, STYLE_GUIDES.nature, "imrad", {
    type: "preset",
    styleId: "nature",
  });
  const natStat0 = natureAudit.errors.find((e) => e.rule === "NAT-L1-STAT0");
  assert.ok(natStat0, "Expected Nature leading-zero requirement flag on p < .001");
  assert.equal(natStat0.fixed_snippet, "p < 0.001");
});

test("clean and tracked-changes .docx exports produce valid OOXML with revision marks", async () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const ieee = STYLE_GUIDES.ieee;
  const audit = runDeterministicAudit(sample.ast, ieee, "imrad", {
    type: "preset",
    styleId: "ieee",
  });
  const fixedAll = audit.errors.map((e) => ({ ...e, status: "accepted" as const }));
  const formattedAst = applyAuditFixes(sample.ast, fixedAll, ieee, true);

  // 1. Clean .docx validation
  const cleanDoc = buildCleanDocxDocument(formattedAst, ieee);
  const cleanBuf = await Packer.toBuffer(cleanDoc);
  const cleanZip = await JSZip.loadAsync(cleanBuf);

  assert.ok(cleanZip.file("[Content_Types].xml"), "Missing [Content_Types].xml");
  assert.ok(cleanZip.file("word/styles.xml"), "Missing word/styles.xml");
  const cleanXml = await cleanZip.file("word/document.xml")!.async("string");
  assert.ok(cleanXml.startsWith("<?xml"), "document.xml must start with XML declaration");
  assert.ok(cleanXml.includes("<w:pgMar"), "Missing page margin OOXML element");
  assert.ok(cleanXml.includes("w:hanging="), "Missing hanging indent on references");
  assert.ok(cleanXml.includes("I. INTRODUCTION"), "Missing sequential Roman H1 heading");
  assert.ok(cleanXml.includes("III. RESULTS"), "Roman H1 numbering skipped III.");

  // 2. Tracked Changes .docx validation (real OOXML w:del / w:ins)
  const trackedDoc = buildTrackedChangesDocxDocument(formattedAst, fixedAll, ieee);
  const trackedBuf = await Packer.toBuffer(trackedDoc);
  const trackedZip = await JSZip.loadAsync(trackedBuf);
  const trackedXml = await trackedZip.file("word/document.xml")!.async("string");

  assert.ok(trackedXml.includes("<w:del "), "Tracked changes .docx missing native <w:del> tag");
  assert.ok(trackedXml.includes("<w:ins "), "Tracked changes .docx missing native <w:ins> tag");
  assert.ok(
    trackedXml.includes("Tracked Changes &amp; Compliance Log"),
    "Tracked changes .docx missing compliance revision log appendix"
  );
});

test("venue presets enforce page estimates and reference formatters without em dashes", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const naturePages = estimatePageCount(sample.ast, STYLE_GUIDES.nature);
  assert.ok(naturePages >= 1 && naturePages < 5, `Unexpected page estimate: ${naturePages}`);

  const refFormatted = formatReferenceEntry(sample.ast.references[0], 0, STYLE_GUIDES.neurips);
  assert.ok(refFormatted.startsWith("[1] "));
  assert.ok(!refFormatted.includes("—"));

  const scores = computeComplianceScores([]);
  assert.equal(scores.score, 100);
});

test("BibTeX and RIS parsers import entries and deduplicate by DOI", () => {
  const bib = `
    @article{chen2024test,
      author = {Chen, Maya and Patel, Rajiv},
      title = {Clinical Verification Protocols},
      journal = {Journal of AI Methods},
      year = {2024},
      doi = {10.1000/xyz123}
    }
    @article{chen2024dup,
      author = {Chen, M.},
      title = {Clinical Verification Protocols},
      journal = {Journal of AI Methods},
      year = {2024},
      doi = {https://doi.org/10.1000/xyz123}
    }
  `;
  const parsedBib = parseBibTex(bib);
  assert.equal(parsedBib.length, 2);
  const deduped = deduplicateReferences(parsedBib);
  assert.equal(deduped.refs.length, 1);
  assert.equal(deduped.removedCount, 1);

  const ris = `
TY  - JOUR
AU  - Novak, Elena
TI  - Grounded Summarization Benchmarks
JO  - Biomedical Informatics
PY  - 2025
DO  - 10.1000/abc999
ER  - 
  `;
  const parsedRis = parseRis(ris);
  assert.equal(parsedRis.length, 1);
  assert.equal(parsedRis[0].authorLast, "Novak");
  assert.equal(parsedRis[0].doi, "10.1000/abc999");
});

test("all 38 citation styles and venue presets audit cleanly with zero em dashes", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const requiredIds = [
    // Author-Date (9)
    "apa7", "harvard", "chicago_ad", "turabian_ad", "aaa", "apsa", "asa", "cse_ny", "gsa",
    // Author-Page / Alpha-Numeric (3)
    "mla9", "mhra", "cse_cn",
    // Medical (4)
    "ama", "vancouver", "nlm", "icmje",
    // STEM (8)
    "ieee", "acm", "acs", "aip", "ams", "asce", "asme", "cse_cs",
    // Humanities & Law (8)
    "chicago17", "turabian_nb", "bluebook", "alwd", "oscola", "mcgill", "aglc", "sbl",
    // Venues (6 additional beyond acm)
    "neurips", "acl", "lncs", "elsevier", "nature", "arxiv",
  ] as const;

  for (const id of requiredIds) {
    const spec = STYLE_GUIDES[id];
    assert.ok(spec, `Missing style spec: ${id}`);
    assert.ok(!spec.description.includes("—"), `Em dash in ${id} description`);
    const formatted = formatReferenceEntry(sample.ast.references[0], 0, spec);
    assert.ok(formatted.length > 15, `Empty formatted ref for ${id}`);
    assert.ok(!formatted.includes("—"), `Em dash in ${id} reference output`);
    const audit = runDeterministicAudit(sample.ast, spec, "imrad", {
      type: "preset",
      styleId: id,
    });
    assert.ok(audit.score >= 0 && audit.score <= 100);
  }
});

test("reconstructPageLines reads two-column PDF header, left col, then right col", () => {
  // Synthetic 612pt Letter page with 1 spanning title + 6 left-col + 6 right-col items
  const items = [
    { x: 90, y: 740, width: 430, str: "Two-Column Paper Title" },
    { x: 50, y: 680, width: 120, str: "Left line 1" },
    { x: 50, y: 660, width: 120, str: "Left line 2" },
    { x: 50, y: 640, width: 120, str: "Left line 3" },
    { x: 50, y: 620, width: 120, str: "Left line 4" },
    { x: 50, y: 600, width: 120, str: "Left line 5" },
    { x: 50, y: 580, width: 120, str: "Left line 6" },
    { x: 330, y: 680, width: 120, str: "Right line 1" },
    { x: 330, y: 660, width: 120, str: "Right line 2" },
    { x: 330, y: 640, width: 120, str: "Right line 3" },
    { x: 330, y: 620, width: 120, str: "Right line 4" },
    { x: 330, y: 600, width: 120, str: "Right line 5" },
    { x: 330, y: 580, width: 120, str: "Right line 6" },
  ];
  const res = reconstructPageLines(items, 612);
  assert.equal(res.isTwoColumn, true);
  assert.equal(res.lines[0], "Two-Column Paper Title");
  assert.equal(res.lines[1], "Left line 1");
  assert.equal(res.lines[6], "Left line 6");
  assert.equal(res.lines[7], "Right line 1");
  assert.equal(res.lines[12], "Right line 6");
});

test("orderReferencesAndCitations sorts alphabetically (APA) vs by appearance (IEEE)", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const apaOrdered = orderReferencesAndCitations(sample.ast, STYLE_GUIDES.apa7);
  assert.equal(apaOrdered.references[0].authorLast, "Brown");
  assert.equal(apaOrdered.references[1].authorLast, "Gao");
  assert.equal(apaOrdered.references[5].authorLast, "Zhang");

  const ieeeOrdered = orderReferencesAndCitations(sample.ast, STYLE_GUIDES.ieee);
  assert.equal(ieeeOrdered.references[0].authorLast, "Vaswani");
  assert.equal(ieeeOrdered.references[1].authorLast, "Lewis");
  assert.equal(ieeeOrdered.references[2].authorLast, "Gao");
  assert.equal(ieeeOrdered.references[3].authorLast, "Lee");
  assert.equal(ieeeOrdered.references[4].authorLast, "Zhang");
});

test("APA italic stat fix emits real OOXML <w:i/> runs in exported .docx", async () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const apa = STYLE_GUIDES.apa7;
  const audit = runDeterministicAudit(sample.ast, apa, "imrad", {
    type: "preset",
    styleId: "apa7",
  });
  const acceptedStat = audit.errors.map((e) =>
    e.rule === "APA-L1-STATIT" ? { ...e, status: "accepted" as const } : e
  );
  const updated = applyAuditFixes(sample.ast, acceptedStat, apa, true);
  const resText = updated.sections[3].blocks[0].text;
  assert.ok(resText.includes("*p* < .001"), `Expected "*p* < .001" in fixed block, got: ${resText}`);

  const segs = parseInlineItalicSegments(resText);
  assert.ok(segs.some((s) => s.italic && s.text === "p"));

  const doc = buildCleanDocxDocument(updated, apa);
  const buf = await Packer.toBuffer(doc);
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file("word/document.xml")!.async("string");
  assert.ok(xml.includes("<w:i"), "Expected native OOXML italic tag <w:i/> in exported .docx");
  assert.ok(!xml.includes("*p*"), "Raw markdown *p* must be converted to real italic XML run");
});

test("parseRawTextToAST parses plain-text manuscripts with citations and DOIs", () => {
  const plain = `
Evaluating Verification Pipelines in Clinical NLP
Maya Chen, Rajiv Patel

Abstract
This empirical study evaluates deterministic citation checking across clinical summaries.
Keywords: NLP, clinical safety, citations

Introduction
Automated drafting saves clinician time when outputs stay grounded (Lewis et al., 2020).

Methods
We sampled 400 hospital discharge notes from two clinics.

References
Lewis, P., Perez, E. (2020). Retrieval-augmented generation for knowledge-intensive NLP tasks. NeurIPS. https://doi.org/10.48550/arXiv.2005.11401
  `.trim();

  const ast = parseRawTextToAST(plain, {
    filename: "clinical.txt",
    sourceFormat: "paste",
  });

  assert.equal(ast.title, "Evaluating Verification Pipelines in Clinical NLP");
  assert.ok(ast.authors.length >= 2);
  assert.ok(ast.abstract.includes("deterministic citation checking"));
  assert.ok(ast.keywords.includes("NLP"));
  assert.equal(ast.sections.length, 2);
  assert.equal(ast.sections[0].heading, "Introduction");
  assert.equal(ast.citations.length, 1);
  assert.equal(ast.citations[0].authorLast, "Lewis");
  assert.equal(ast.references.length, 1);
  assert.equal(ast.references[0].doi, "10.48550/arXiv.2005.11401");
});

test("parseRawTextToAST parses LaTeX (.tex) sections, abstract, cite, and bibitem", () => {
  const tex = `
\\documentclass{article}
\\title{Sparse Graph Verification for Edge Networks}
\\author{Samiul Rahman \\and Hannah Kim}
\\begin{document}
\\maketitle
\\begin{abstract}
We present a compact graph neural verifier for constrained edge routers.
\\end{abstract}
\\section{Introduction}
Prior graph baselines demand heavy memory budgets on roadside nodes \\cite{kipf2017}.
\\subsection{Threat Model}
Latency spikes above 20 ms cause missed control frames in urban corridors.
\\begin{thebibliography}{9}
\\bibitem{kipf2017} Kipf, T. (2017). Semi-supervised classification with GCNs. 10.48550/arXiv.1609.02907
\\end{thebibliography}
\\end{document}
  `.trim();

  const ast = parseRawTextToAST(tex, {
    filename: "edge.tex",
    sourceFormat: "tex",
  });

  assert.equal(ast.title, "Sparse Graph Verification for Edge Networks");
  assert.deepEqual(ast.authors, ["Samiul Rahman", "Hannah Kim"]);
  assert.ok(ast.abstract.includes("compact graph neural verifier"));
  assert.equal(ast.sections.length, 2);
  assert.equal(ast.sections[0].level, 1);
  assert.equal(ast.sections[1].level, 2);
  assert.equal(ast.references.length, 1);
  assert.equal(ast.references[0].doi, "10.48550/arXiv.1609.02907");
});

test("CSE Citation-Name sorts references alphabetically while assigning numeric indices", () => {
  const sample = SAMPLE_PAPERS.find((p) => p.id === "apa-imrad")!;
  const ordered = orderReferencesAndCitations(sample.ast, STYLE_GUIDES.cse_cn);
  assert.equal(ordered.references[0].authorLast, "Brown");
  assert.equal(ordered.references[1].authorLast, "Gao");
  const gaoCit = ordered.citations.find((c) => c.authorLast === "Gao");
  assert.equal(gaoCit?.numericIndex, 2);
});

test("rule-updates registry covers all 38 styles with valid metadata and POST /api/rules/check", async () => {
  const all = getAllRuleUpdates();
  assert.equal(all.length, 38);
  assert.ok(all.some((u) => u.styleId === "ieee" && u.status === "updated"));
  assert.ok(all.some((u) => u.styleId === "neurips" && u.status === "updated"));

  const apaInfo = getRuleUpdateForStyle(STYLE_GUIDES.apa7);
  assert.equal(apaInfo.edition, "7th ed. (2020)");
  assert.ok(apaInfo.sourceUrl?.startsWith("https://"));

  // Invoke the actual Next.js POST route handler directly
  const { POST } = await import("../src/app/api/rules/check/route");
  const { NextRequest } = await import("next/server");

  const reqAll = new NextRequest("http://localhost:3000/api/rules/check", {
    method: "POST",
    body: JSON.stringify({ checkAll: true }),
    headers: { "Content-Type": "application/json" },
  });
  const resAll = await POST(reqAll);
  assert.equal(resAll.status, 200);
  const bodyAll = (await resAll.json()) as {
    total_styles: number;
    updated_count: number;
    checked_at: string;
  };
  assert.equal(bodyAll.total_styles, 38);
  assert.ok(bodyAll.updated_count >= 5);
  assert.ok(bodyAll.checked_at);

  const reqOne = new NextRequest("http://localhost:3000/api/rules/check", {
    method: "POST",
    body: JSON.stringify({ styleId: "bluebook", verifySource: false }),
    headers: { "Content-Type": "application/json" },
  });
  const resOne = await POST(reqOne);
  assert.equal(resOne.status, 200);
  const bodyOne = (await resOne.json()) as { active: { styleId: string; edition: string } };
  assert.equal(bodyOne.active.styleId, "bluebook");
  assert.equal(bodyOne.active.edition, "21st ed.");
});
