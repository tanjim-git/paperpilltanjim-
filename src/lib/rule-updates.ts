import { STYLE_LIST } from "./styles";
import { StyleId, StyleRuleSpec } from "./types";

export interface RuleUpdateEntry {
  styleId: StyleId;
  name: string;
  shortName: string;
  edition: string;
  effectiveYear: string;
  lastVerified: string;
  status: "current" | "updated";
  sourceUrl?: string;
  highlights: string[];
}

const RULE_META: Partial<
  Record<
    Exclude<StyleId, "custom">,
    {
      effectiveYear: string;
      status: "current" | "updated";
      sourceUrl?: string;
      highlights: string[];
    }
  >
> = {
  apa7: {
    effectiveYear: "2020",
    status: "current",
    sourceUrl: "https://apastyle.apa.org/",
    highlights: [
      "Student papers omit running head unless instructor requires it.",
      "List up to 20 authors before using ellipsis in References.",
      "Format DOIs as https://doi.org/... without 'DOI:' prefix.",
      "Omit leading zero for bounded stats (p < .001) and italicize p, t, F, d.",
    ],
  },
  mla9: {
    effectiveYear: "2021",
    status: "current",
    sourceUrl: "https://style.mla.org/",
    highlights: [
      "Optional inclusive language and annotated bibliography guidance.",
      "Include https:// in DOIs and omit 'http://' on web URLs.",
      "Nine core container elements with consistent Works Cited punctuation.",
    ],
  },
  ieee: {
    effectiveYear: "2024",
    status: "updated",
    sourceUrl: "https://ieeeauthorcenter.ieee.org/",
    highlights: [
      "2024 Editorial Manual clarifies preprint/arXiv DOI and dataset citation format.",
      "Retains bracketed numeric citations [1] in order of first appearance.",
      "Requires leading zero before decimals (p < 0.001).",
    ],
  },
  cse_ny: {
    effectiveYear: "2024",
    status: "updated",
    sourceUrl: "https://www.councilscienceeditors.org/",
    highlights: [
      "Updated to CSE 9th Edition (2024) with refreshed electronic source rules.",
      "Omits periods inside author initials and keeps Name-Year sorting.",
    ],
  },
  cse_cn: {
    effectiveYear: "2024",
    status: "updated",
    sourceUrl: "https://www.councilscienceeditors.org/",
    highlights: [
      "Updated to CSE 9th Edition (2024) numeric Citation-Name rules.",
      "Alphabetizes reference list before assigning superscript numbers.",
    ],
  },
  cse_cs: {
    effectiveYear: "2024",
    status: "updated",
    sourceUrl: "https://www.councilscienceeditors.org/",
    highlights: [
      "Updated to CSE 9th Edition (2024) Citation-Sequence ordering.",
      "Assigns superscript numbers strictly in order of first appearance.",
    ],
  },
  mhra: {
    effectiveYear: "2024",
    status: "updated",
    sourceUrl: "https://www.mhra.org.uk/style/",
    highlights: [
      "Updated to MHRA 4th Edition (2024) with expanded open-access & DOI notes.",
      "Retains single quotation marks for article and chapter titles.",
    ],
  },
  mcgill: {
    effectiveYear: "2023",
    status: "current",
    sourceUrl: "https://lawjournal.mcgill.ca/cite-guide/",
    highlights: [
      "10th Edition bilingual-ready citation rules with neutral citations.",
      "Updated guidance for Indigenous legal sources and online tribunal records.",
    ],
  },
  bluebook: {
    effectiveYear: "2020",
    status: "current",
    sourceUrl: "https://www.legalbluebook.com/",
    highlights: [
      "21st Edition removes mandatory 'available at' for stable online PDFs.",
      "Retains pincite spacing and Table of Authorities conventions.",
    ],
  },
  oscola: {
    effectiveYear: "2012",
    status: "current",
    sourceUrl: "https://www.law.ox.ac.uk/oscola",
    highlights: [
      "Minimal punctuation footnotes on A4 paper with unpunctuated abbreviations.",
    ],
  },
  neurips: {
    effectiveYear: "2025",
    status: "updated",
    sourceUrl: "https://neurips.cc/",
    highlights: [
      "9-page main text limit excluding references, checklist, and appendix.",
      "5.5-inch single-column 10pt layout with required paper checklist.",
    ],
  },
  acl: {
    effectiveYear: "2025",
    status: "updated",
    sourceUrl: "https://aclrollingreview.org/",
    highlights: [
      "Mandatory Limitations section (placed after Conclusion, outside page limit).",
      "8-page long paper limit on A4 two-column 11pt template.",
    ],
  },
  nature: {
    effectiveYear: "2025",
    status: "current",
    sourceUrl: "https://www.nature.com/nature/for-authors",
    highlights: [
      "Concise 200-word summary paragraph and ~3,000-word main article budget.",
      "Superscript numbered citations and leading zeros on decimals (p < 0.001).",
    ],
  },
};

export function getRuleUpdateForStyle(style: StyleRuleSpec): RuleUpdateEntry {
  const meta = style.id === "custom" ? undefined : RULE_META[style.id];
  return {
    styleId: style.id,
    name: style.name,
    shortName: style.shortName,
    edition: style.edition,
    effectiveYear: meta?.effectiveYear ?? "2025",
    lastVerified: "2026-12-31",
    status: meta?.status ?? "current",
    sourceUrl: meta?.sourceUrl,
    highlights:
      meta?.highlights ?? [
        `Active format: ${style.fontFamily} ${style.fontSizePt}pt, ${style.lineSpacing}x spacing, ${style.marginInches.top}" margins.`,
        `Reference section "${style.referenceHeading}" sorted by ${style.referenceOrdering}.`,
        style.requireDoi
          ? "DOI verification enabled via live Crossref lookup."
          : "DOI optional for this style guide.",
      ],
  };
}

export function getAllRuleUpdates(): RuleUpdateEntry[] {
  return STYLE_LIST.map((s) => getRuleUpdateForStyle(s));
}
