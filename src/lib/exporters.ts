import {
  AlignmentType,
  BorderStyle,
  DeletedTextRun,
  Document,
  Footer,
  Header,
  HeadingLevel,
  InsertedTextRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { jsPDF } from "jspdf";
import { AuditError, AuditResponse, DocumentAST, StyleRuleSpec } from "./types";
import { formatHeadingLabel, formatReferenceEntry } from "./styles";
import { APP_NAME } from "./config";
import { downloadBlob, downloadText, parseInlineItalicSegments, slugify } from "./utils";

const TWIPS_PER_INCH = 1440;

function halfPoints(pt: number): number {
  return Math.round(pt * 2);
}

function lineTwips(multiplier: number): number {
  return Math.round(multiplier * 240);
}

function headingLevelFor(level: number) {
  switch (level) {
    case 1:
      return HeadingLevel.HEADING_1;
    case 2:
      return HeadingLevel.HEADING_2;
    case 3:
      return HeadingLevel.HEADING_3;
    case 4:
      return HeadingLevel.HEADING_4;
    default:
      return HeadingLevel.HEADING_5;
  }
}

function buildHeaderFooter(ast: DocumentAST, style: StyleRuleSpec) {
  const font = style.fontFamily;
  const sz = halfPoints(style.fontSizePt - 1);

  const headerChildren: Paragraph[] = [];
  if (style.runningHeadRequired || style.pageNumberPosition === "top-right") {
    const runs: TextRun[] = [];
    if (style.runningHeadRequired) {
      runs.push(
        new TextRun({
          text: `${ast.runningHead.toUpperCase().slice(0, style.runningHeadMaxChars)}    `,
          font,
          size: sz,
          color: "334155",
        })
      );
    }
    if (style.pageNumberPosition === "top-right") {
      runs.push(
        new TextRun({
          children: [PageNumber.CURRENT],
          font,
          size: sz,
          color: "334155",
        })
      );
    }
    headerChildren.push(
      new Paragraph({
        alignment: style.runningHeadRequired ? AlignmentType.LEFT : AlignmentType.RIGHT,
        children: runs,
      })
    );
  }

  const footerChildren: Paragraph[] = [];
  if (style.pageNumberPosition === "bottom-center" || style.pageNumberPosition === "bottom-right") {
    footerChildren.push(
      new Paragraph({
        alignment:
          style.pageNumberPosition === "bottom-center"
            ? AlignmentType.CENTER
            : AlignmentType.RIGHT,
        children: [
          new TextRun({
            children: [PageNumber.CURRENT],
            font,
            size: sz,
            color: "475569",
          }),
        ],
      })
    );
  }

  return {
    headers:
      headerChildren.length > 0 ? { default: new Header({ children: headerChildren }) } : undefined,
    footers:
      footerChildren.length > 0 ? { default: new Footer({ children: footerChildren }) } : undefined,
  };
}

function buildTableNode(rows: string[][], font: string, sizePt: number): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      (r, rIdx) =>
        new TableRow({
          children: r.map(
            (cell) =>
              new TableCell({
                shading:
                  rIdx === 0
                    ? { type: ShadingType.SOLID, color: "F1F5F9" }
                    : undefined,
                borders: {
                  top: { style: BorderStyle.SINGLE, size: rIdx === 0 ? 8 : 2, color: "CBD5E1" },
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: rIdx === 0 || rIdx === rows.length - 1 ? 8 : 2,
                    color: "CBD5E1",
                  },
                  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                },
                children: [
                  new Paragraph({
                    spacing: { before: 60, after: 60 },
                    children: [
                      new TextRun({
                        text: cell,
                        bold: rIdx === 0,
                        font,
                        size: halfPoints(Math.max(9, sizePt - 1)),
                      }),
                    ],
                  }),
                ],
              })
          ),
        })
    ),
  });
}

function buildDocxParagraphs(
  ast: DocumentAST,
  style: StyleRuleSpec,
  trackedErrors?: AuditError[]
): (Paragraph | Table)[] {
  const font = style.fontFamily;
  const bodySize = halfPoints(style.fontSizePt);
  const line = lineTwips(style.lineSpacing);
  const children: (Paragraph | Table)[] = [];
  let revId = 1;
  const nowIso = new Date().toISOString();

  // Title Block
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 240, after: 180, line },
      children: [
        new TextRun({
          text: ast.title,
          bold: true,
          font,
          size: halfPoints(style.fontSizePt + (style.id === "ieee" ? 6 : 2)),
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80, line },
      children: [
        new TextRun({
          text: ast.authors.join(", "),
          font,
          size: bodySize,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280, line },
      children: [
        new TextRun({
          text: ast.affiliation,
          italics: style.id === "ieee",
          font,
          size: halfPoints(Math.max(9, style.fontSizePt - 1)),
          color: "475569",
        }),
      ],
    })
  );

  // Abstract
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 80, line },
      children: [
        new TextRun({
          text: "Abstract",
          bold: true,
          font,
          size: bodySize,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      spacing: { after: 120, line },
      children: [
        new TextRun({
          text: ast.abstract,
          font,
          size: bodySize,
        }),
      ],
    })
  );

  if (ast.keywords.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 260, line },
        children: [
          new TextRun({ text: "Keywords: ", italics: true, bold: true, font, size: bodySize }),
          new TextRun({ text: ast.keywords.join(", "), font, size: bodySize }),
        ],
      })
    );
  }

  // Sections
  let h1Counter = 0;
  ast.sections.forEach((sec) => {
    const displayIdx = sec.level === 1 ? h1Counter++ : Math.max(0, h1Counter - 1);
    const formattedHeading = formatHeadingLabel(sec.heading, displayIdx, sec.level, style);
    children.push(
      new Paragraph({
        heading: headingLevelFor(sec.level),
        alignment:
          sec.level === 1 && style.headingStyle === "title-bold-center"
            ? AlignmentType.CENTER
            : AlignmentType.LEFT,
        spacing: { before: 240, after: 120, line },
        children: [
          new TextRun({
            text: formattedHeading,
            bold: true,
            italics: sec.level >= 3,
            font,
            size: bodySize,
          }),
        ],
      })
    );

    for (const blk of sec.blocks) {
      if (blk.type === "table") {
        const capText = `${blk.label || "Table"}: ${blk.caption || blk.text}`;
        if (style.tableCaptionPosition === "above") {
          children.push(
            new Paragraph({
              spacing: { before: 160, after: 60 },
              children: [
                new TextRun({ text: capText, bold: true, italics: true, font, size: halfPoints(style.fontSizePt - 1) }),
              ],
            })
          );
        }
        if (blk.rows && blk.rows.length > 0) {
          children.push(buildTableNode(blk.rows, font, style.fontSizePt));
        }
        if (style.tableCaptionPosition === "below") {
          children.push(
            new Paragraph({
              spacing: { before: 60, after: 160 },
              children: [
                new TextRun({ text: capText, italics: true, font, size: halfPoints(style.fontSizePt - 1) }),
              ],
            })
          );
        }
        continue;
      }

      if (blk.type === "figure") {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 160, after: 160 },
            border: {
              top: { style: BorderStyle.DASHED, size: 4, color: "CBD5E1" },
              bottom: { style: BorderStyle.DASHED, size: 4, color: "CBD5E1" },
              left: { style: BorderStyle.DASHED, size: 4, color: "CBD5E1" },
              right: { style: BorderStyle.DASHED, size: 4, color: "CBD5E1" },
            },
            children: [
              new TextRun({
                text: `[${blk.label || "Figure"}: ${blk.caption || blk.text}]`,
                italics: true,
                font,
                size: halfPoints(style.fontSizePt - 1),
                color: "475569",
              }),
            ],
          })
        );
        continue;
      }

      // If building Tracked Changes .docx, emit real Word w:del / w:ins runs
      const blockChanges = trackedErrors?.filter(
        (e) =>
          e.target_id === blk.id &&
          e.original_snippet &&
          e.fixed_snippet &&
          (e.meta_fix?.kind === "tone" || e.meta_fix?.kind === "citation_style")
      );

      if (blockChanges && blockChanges.length > 0) {
        let remaining = blk.text;
        const runs: (TextRun | DeletedTextRun | InsertedTextRun)[] = [];
        for (const chg of blockChanges) {
          const needle = chg.status === "accepted" ? chg.fixed_snippet : chg.original_snippet;
          const idx = remaining.indexOf(needle);
          if (idx !== -1) {
            if (idx > 0) {
              runs.push(new TextRun({ text: remaining.slice(0, idx), font, size: bodySize }));
            }
            runs.push(
              new DeletedTextRun({
                id: revId++,
                author: `${APP_NAME} Auditor`,
                date: nowIso,
                text: chg.original_snippet,
                font,
                size: bodySize,
              })
            );
            runs.push(
              new InsertedTextRun({
                id: revId++,
                author: `${APP_NAME} Auditor`,
                date: nowIso,
                text: chg.fixed_snippet,
                font,
                size: bodySize,
              })
            );
            remaining = remaining.slice(idx + needle.length);
          }
        }
        if (remaining) {
          runs.push(new TextRun({ text: remaining, font, size: bodySize }));
        }
        children.push(
          new Paragraph({
            spacing: { after: 120, line },
            indent: style.columns === 1 ? { firstLine: 360 } : undefined,
            children: runs,
          })
        );
      } else {
        const segRuns = parseInlineItalicSegments(blk.text).map(
          (seg) =>
            new TextRun({
              text: seg.text,
              italics: seg.italic,
              font,
              size: bodySize,
            })
        );
        children.push(
          new Paragraph({
            spacing: { after: 120, line },
            indent: style.columns === 1 ? { firstLine: 360 } : undefined,
            children: segRuns,
          })
        );
      }
    }
  });

  // References / Works Cited / Bibliography with native hanging indents
  if (ast.references.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment:
          style.headingStyle === "title-bold-center"
            ? AlignmentType.CENTER
            : AlignmentType.LEFT,
        spacing: { before: 320, after: 140, line },
        pageBreakBefore: style.id === "apa7" || style.id === "mla9",
        children: [
          new TextRun({
            text: style.referenceHeading,
            bold: true,
            font,
            size: bodySize,
          }),
        ],
      })
    );

    const hangTwips = Math.round(style.hangingIndentInches * TWIPS_PER_INCH);
    ast.references.forEach((ref, idx) => {
      const formatted = formatReferenceEntry(ref, idx, style);
      children.push(
        new Paragraph({
          spacing: { after: style.id === "ieee" ? 80 : 120, line },
          indent: { left: hangTwips, hanging: hangTwips },
          children: [new TextRun({ text: formatted, font, size: bodySize })],
        })
      );
    });
  }

  // Appendix: Tracked Changes Revision Log
  if (trackedErrors && trackedErrors.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: true,
        spacing: { before: 200, after: 120 },
        children: [
          new TextRun({
            text: `${APP_NAME} Tracked Changes & Compliance Log`,
            bold: true,
            font: "Arial",
            size: halfPoints(13),
            color: "4338CA",
          }),
        ],
      })
    );

    const logRows = [
      ["Rule", "Layer", "Severity", "Status", "Original → Fixed"],
      ...trackedErrors.map((e) => [
        e.rule,
        `L${e.layer}`,
        e.severity.toUpperCase(),
        e.status.toUpperCase(),
        `${e.original_snippet}  →  ${e.fixed_snippet}`,
      ]),
    ];
    children.push(buildTableNode(logRows, "Arial", 9));
  }

  return children;
}

/** 1. Clean publication-ready .docx export */
/** Build a clean publication-ready Document instance (shared by browser export & Node tests) */
export function buildCleanDocxDocument(ast: DocumentAST, style: StyleRuleSpec): Document {
  const { headers, footers } = buildHeaderFooter(ast, style);
  return new Document({
    creator: APP_NAME,
    title: ast.title,
    description: `Formatted by ${APP_NAME} (${style.name})`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: style.pageSize === "A4" ? 11906 : 12240,
              height: style.pageSize === "A4" ? 16838 : 15840,
            },
            margin: {
              top: Math.round(style.marginInches.top * TWIPS_PER_INCH),
              right: Math.round(style.marginInches.right * TWIPS_PER_INCH),
              bottom: Math.round(style.marginInches.bottom * TWIPS_PER_INCH),
              left: Math.round(style.marginInches.left * TWIPS_PER_INCH),
            },
          },
          column: style.columns === 2 ? { count: 2, space: 360 } : undefined,
        },
        headers,
        footers,
        children: buildDocxParagraphs(ast, style),
      },
    ],
  });
}

/** Build a Tracked Changes Document instance with native OOXML w:del / w:ins marks */
export function buildTrackedChangesDocxDocument(
  ast: DocumentAST,
  errors: AuditError[],
  style: StyleRuleSpec
): Document {
  const { headers, footers } = buildHeaderFooter(ast, style);
  return new Document({
    creator: `${APP_NAME} Compliance Auditor`,
    title: `${ast.title} (Tracked Changes)`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: style.pageSize === "A4" ? 11906 : 12240,
              height: style.pageSize === "A4" ? 16838 : 15840,
            },
            margin: {
              top: Math.round(style.marginInches.top * TWIPS_PER_INCH),
              right: Math.round(style.marginInches.right * TWIPS_PER_INCH),
              bottom: Math.round(style.marginInches.bottom * TWIPS_PER_INCH),
              left: Math.round(style.marginInches.left * TWIPS_PER_INCH),
            },
          },
        },
        headers,
        footers,
        children: buildDocxParagraphs(ast, style, errors),
      },
    ],
  });
}

/** 1. Clean publication-ready .docx export */
export async function exportCleanDocx(ast: DocumentAST, style: StyleRuleSpec) {
  const doc = buildCleanDocxDocument(ast, style);
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${slugify(ast.title)}-${style.id}-clean.docx`);
}

/** 2. Tracked Changes .docx export with native OOXML revision marks */
export async function exportTrackedChangesDocx(
  ast: DocumentAST,
  errors: AuditError[],
  style: StyleRuleSpec
) {
  const doc = buildTrackedChangesDocxDocument(ast, errors, style);
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${slugify(ast.title)}-${style.id}-tracked-changes.docx`);
}

/** 3. Markdown Audit Report (.md) */
export function exportAuditReportMarkdown(
  ast: DocumentAST,
  audit: AuditResponse,
  style: StyleRuleSpec
) {
  const lines: string[] = [
    `# ${APP_NAME} Compliance Audit Report`,
    "",
    `**Manuscript:** ${ast.title}  `,
    `**Target Style:** ${style.name} (${style.edition})  `,
    `**Paper Type:** ${audit.paper_type}  `,
    `**Compliance Score:** ${audit.score}% (Baseline: ${audit.baseline_score}%)  `,
    `**Generated:** ${new Date(audit.generated_at).toLocaleString()}  `,
    `**Privacy:** Processed locally with zero model training retention. Citations and ${ast.lockedTerms.length} technical terms locked.`,
    "",
    "## Executive Summary",
    "",
    audit.summary,
    "",
    "## Layer Breakdown",
    "",
    "| Layer | Domain | Score | Open Issues |",
    "| :--- | :--- | :---: | :---: |",
    `| Layer 1 | Deterministic Formatting | ${audit.layer_scores.layer1}% | ${audit.errors.filter((e) => e.layer === 1 && e.status !== "accepted").length} |`,
    `| Layer 2 | Citation & Reference Integrity | ${audit.layer_scores.layer2}% | ${audit.errors.filter((e) => e.layer === 2 && e.status !== "accepted").length} |`,
    `| Layer 3 | Research Structure & Tone | ${audit.layer_scores.layer3}% | ${audit.errors.filter((e) => e.layer === 3 && e.status !== "accepted").length} |`,
    "",
    "## Detailed Violation Log",
    "",
  ];

  for (const layer of [1, 2, 3] as const) {
    const label =
      layer === 1
        ? "Layer 1: Deterministic Formatting"
        : layer === 2
          ? "Layer 2: Citation & Reference Integrity"
          : "Layer 3: Research Structure & Tone";
    lines.push(`### ${label}`, "");
    const items = audit.errors.filter((e) => e.layer === layer);
    if (items.length === 0) {
      lines.push("_No violations detected in this layer._", "");
      continue;
    }
    for (const e of items) {
      lines.push(
        `#### \`${e.rule}\`: ${e.rule_title} (${e.severity.toUpperCase()} | ${e.status.toUpperCase()})`,
        `- **Section:** ${e.section}`,
        `- **Original:** ${e.original_snippet}`,
        `- **Suggested Fix:** ${e.fixed_snippet}`,
        `- **Rationale:** ${e.reason}`,
        ""
      );
    }
  }

  downloadText(
    lines.join("\n"),
    `${slugify(ast.title)}-audit-report.md`,
    "text/markdown;charset=utf-8"
  );
}

/** 4. Real downloadable Audit Report (.pdf) via jsPDF */
export function exportAuditReportPdf(
  ast: DocumentAST,
  audit: AuditResponse,
  style: StyleRuleSpec
) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const margin = 44;
  const maxWidth = 612 - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > 748) {
      doc.addPage();
      y = 48;
    }
  };

  // Header bar (#404E3B Deep Pine Olive)
  doc.setFillColor(64, 78, 59);
  doc.rect(0, 0, 612, 86, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(`${APP_NAME} Compliance Audit Report`, margin, 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`${style.name}  •  100% Free Academic Formatter & Auditor`, margin, 58);

  // Score badge on header right
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(492, 22, 76, 42, 6, 6, "F");
  doc.setTextColor(64, 78, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(`${audit.score}%`, 530, 44, { align: "center" });
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("COMPLIANCE", 530, 56, { align: "center" });

  y = 114;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  const titleLines = doc.splitTextToSize(ast.title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 16 + 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Authors: ${ast.authors.join(", ")}  |  Baseline Score: ${audit.baseline_score}%  |  Issues: ${audit.errors.length}`,
    margin,
    y
  );
  y += 20;

  // Layer cards row
  const cardW = (maxWidth - 20) / 3;
  const layerMeta = [
    { label: "L1 Formatting", score: audit.layer_scores.layer1 },
    { label: "L2 Citations", score: audit.layer_scores.layer2 },
    { label: "L3 Structure", score: audit.layer_scores.layer3 },
  ];
  layerMeta.forEach((lm, idx) => {
    const x = margin + idx * (cardW + 10);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, 44, 5, 5, "FD");
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(lm.label, x + 12, y + 17);
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(`${lm.score}%`, x + 12, y + 34);
  });
  y += 66;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Audit Findings", margin, y);
  y += 14;

  for (const err of audit.errors) {
    const reasonLines = doc.splitTextToSize(err.reason, maxWidth - 16);
    const fixLines = doc.splitTextToSize(`Fix: ${err.fixed_snippet}`, maxWidth - 16);
    const blockH = 26 + reasonLines.length * 11 + fixLines.length * 11 + 12;
    ensureSpace(blockH);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, maxWidth, blockH - 6, 4, 4, "FD");

    doc.setFont("courier", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(108, 132, 128);
    doc.text(`${err.rule}  [L${err.layer} • ${err.severity.toUpperCase()} • ${err.status.toUpperCase()}]`, margin + 8, y + 14);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(27, 35, 25);
    doc.text(err.rule_title, margin + 8, y + 27);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(83, 102, 97);
    doc.text(reasonLines, margin + 8, y + 39);
    const fixY = y + 39 + reasonLines.length * 11;
    doc.setTextColor(64, 78, 59);
    doc.text(fixLines, margin + 8, fixY);

    y += blockH;
  }

  doc.save(`${slugify(ast.title)}-audit-report.pdf`);
}

/** 5. LaTeX (.tex) Export matching active style guide */
export function exportLatex(ast: DocumentAST, style: StyleRuleSpec) {
  const esc = (s: string) =>
    s
      .replace(/\\/g, "\\textbackslash{}")
      .replace(/([&%$#_{}])/g, "\\$1")
      .replace(/\*([A-Za-z]{1,4})\*/g, "\\textit{$1}");

  const docClass =
    style.id === "ieee"
      ? `\\documentclass[conference]{IEEEtran}`
      : `\\documentclass[${style.fontSizePt}pt,${style.pageSize === "A4" ? "a4paper" : "letterpaper"}]{article}`;

  const lines: string[] = [
    `% Generated by ${APP_NAME} | Target Style: ${style.name}`,
    docClass,
    `\\usepackage[margin=${style.marginInches.top}in]{geometry}`,
    style.lineSpacing >= 1.9 ? "\\usepackage{setspace}\n\\doublespacing" : "",
    style.lineSpacing === 1.5 ? "\\usepackage{setspace}\n\\onehalfspacing" : "",
    "\\usepackage[T1]{fontenc}",
    "\\usepackage{hyperref}",
    "\\usepackage{booktabs}",
    "",
    `\\title{${esc(ast.title)}}`,
    `\\author{${ast.authors.map(esc).join(" \\and ")} \\\\ ${esc(ast.affiliation)}}`,
    `\\date{${esc(ast.date ?? "")}}`,
    "",
    "\\begin{document}",
    "\\maketitle",
    "",
    "\\begin{abstract}",
    esc(ast.abstract),
    "\\end{abstract}",
    "",
  ].filter(Boolean);

  for (const sec of ast.sections) {
    const cmd =
      sec.level === 1 ? "\\section" : sec.level === 2 ? "\\subsection" : "\\subsubsection";
    lines.push(`${cmd}{${esc(sec.heading)}}`);
    for (const blk of sec.blocks) {
      if (blk.type === "paragraph") {
        lines.push(esc(blk.text), "");
      } else if (blk.type === "table" && blk.rows && blk.rows.length > 0) {
        const cols = "l".repeat(blk.rows[0].length);
        lines.push(
          "\\begin{table}[htbp]",
          "\\centering",
          `\\caption{${esc(blk.caption || blk.text)}}`,
          `\\begin{tabular}{${cols}}`,
          "\\toprule",
          ...blk.rows.map((r, i) =>
            `${r.map(esc).join(" & ")} \\\\${i === 0 ? "\n\\midrule" : ""}`
          ),
          "\\bottomrule",
          "\\end{tabular}",
          "\\end{table}",
          ""
        );
      } else if (blk.type === "figure") {
        lines.push(
          "\\begin{figure}[htbp]",
          "\\centering",
          `% Insert figure graphic here`,
          `\\caption{${esc(blk.caption || blk.text)}}`,
          "\\end{figure}",
          ""
        );
      }
    }
  }

  if (ast.references.length > 0) {
    lines.push("\\begin{thebibliography}{99}");
    ast.references.forEach((ref, i) => {
      lines.push(`\\bibitem{ref${i + 1}} ${esc(formatReferenceEntry(ref, i, style))}`);
    });
    lines.push("\\end{thebibliography}", "");
  }

  lines.push("\\end{document}");
  downloadText(
    lines.join("\n"),
    `${slugify(ast.title)}-${style.id}.tex`,
    "application/x-tex;charset=utf-8"
  );
}
