import { PaperType, StyleGroup, StyleId, StyleRuleSpec } from "./types";

/** Helper to keep style definitions compact, consistent, and free of em dashes */
function makeStyle(
  overrides: Partial<StyleRuleSpec> &
    Pick<
      StyleRuleSpec,
      "id" | "name" | "shortName" | "badge" | "rulePrefix" | "styleGroup" | "discipline" | "description"
    >
): StyleRuleSpec {
  const isVenue = overrides.category === "venue" || overrides.styleGroup === "venue";
  return {
    edition: "Latest edition",
    fontFamily: "Times New Roman",
    fontSizePt: 12,
    lineSpacing: 2.0,
    marginInches: { top: 1, right: 1, bottom: 1, left: 1 },
    pageSize: "Letter",
    columns: 1,
    runningHeadRequired: false,
    runningHeadMaxChars: 50,
    pageNumberPosition: "top-right",
    hangingIndentInches: 0.5,
    citationFormat: "author-date",
    referenceHeading: "References",
    referenceOrdering: "alphabetical",
    requireDoi: true,
    abstractMaxWords: 250,
    leadingZeroStats: "require",
    italicizeStatSymbols: false,
    headingStyle: "title-bold-left",
    tableCaptionPosition: "above",
    figureCaptionPosition: "below",
    sampleInText: "(Chen & Patel, 2024)",
    sampleReference:
      "Chen, L., & Patel, R. (2024). Title of article. Journal Name, 12(3), 45-62. https://doi.org/10.xxxx/xxxxx",
    ...overrides,
    category: isVenue ? "venue" : "style",
  };
}

export const STYLE_GUIDES: Record<Exclude<StyleId, "custom">, StyleRuleSpec> = {
  // =========================================================================
  // 1. AUTHOR-DATE STYLES
  // =========================================================================
  apa7: makeStyle({
    id: "apa7",
    name: "APA 7th Edition",
    shortName: "APA 7th",
    badge: "APA 7",
    rulePrefix: "APA",
    styleGroup: "author-date",
    discipline: "Psychology, education, nursing, business, and social sciences",
    edition: "7th ed. (2020)",
    runningHeadRequired: true,
    leadingZeroStats: "omit",
    italicizeStatSymbols: true,
    headingStyle: "title-bold-center",
    figureCaptionPosition: "above",
    description:
      "1\" margins, double-spaced, Times New Roman 12pt, running head (max 50 chars), hanging indent 0.5\", author-date citations with DOIs.",
  }),
  harvard: makeStyle({
    id: "harvard",
    name: "Harvard Referencing",
    shortName: "Harvard",
    badge: "Harvard",
    rulePrefix: "HRV",
    styleGroup: "author-date",
    discipline: "Economics, business, and UK, Australian, and Commonwealth universities",
    edition: "Cite Them Right (12th ed.)",
    fontFamily: "Arial",
    fontSizePt: 11,
    lineSpacing: 1.5,
    pageSize: "A4",
    pageNumberPosition: "bottom-right",
    referenceHeading: "Reference List",
    headingStyle: "numbered-decimal",
    sampleInText: "(Chen and Patel, 2024)",
    sampleReference:
      "Chen, L. and Patel, R. (2024) 'Title of article', Journal Name, 12(3), pp. 45-62.",
    description:
      "A4 layout, 1.5 spacing, Arial 11pt, numbered decimal headings, author-date citations, alphabetical Reference List.",
  }),
  chicago_ad: makeStyle({
    id: "chicago_ad",
    name: "Chicago (Author-Date)",
    shortName: "Chicago A-D",
    badge: "CHI AD",
    rulePrefix: "CHIAD",
    styleGroup: "author-date",
    discipline: "Physical, natural, and social sciences",
    edition: "17th ed. (Author-Date)",
    headingStyle: "title-bold-center",
    sampleInText: "(Chen and Patel 2024, 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. 2024. \"Title of Article.\" Journal Name 12 (3): 45-62.",
    description:
      "Author-date parentheses with no comma before year, alphabetical Reference List with 0.5\" hanging indent.",
  }),
  turabian_ad: makeStyle({
    id: "turabian_ad",
    name: "Turabian (Author-Date)",
    shortName: "Turabian A-D",
    badge: "TUR AD",
    rulePrefix: "TURAD",
    styleGroup: "author-date",
    discipline: "Student adaptation of Chicago Author-Date across sciences",
    edition: "9th ed. (Author-Date)",
    headingStyle: "title-bold-center",
    sampleInText: "(Chen and Patel 2024, 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. 2024. \"Title of Article.\" Journal Name 12 (3): 45-62.",
    description:
      "Student-oriented Chicago Author-Date formatting, 1\" margins, double-spaced prose, alphabetical Reference List.",
  }),
  aaa: makeStyle({
    id: "aaa",
    name: "AAA (American Anthropological Association)",
    shortName: "AAA",
    badge: "AAA",
    rulePrefix: "AAA",
    styleGroup: "author-date",
    discipline: "Anthropology and ethnography",
    edition: "AAA Style Guide",
    referenceHeading: "References Cited",
    sampleInText: "(Chen and Patel 2024:48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. 2024. \"Title of Article.\" American Anthropologist 12 (3): 45-62.",
    description:
      "Author-date citations using a colon before page numbers, References Cited section sorted alphabetically.",
  }),
  apsa: makeStyle({
    id: "apsa",
    name: "APSA (American Political Science Association)",
    shortName: "APSA",
    badge: "APSA",
    rulePrefix: "APSA",
    styleGroup: "author-date",
    discipline: "Political science and international relations",
    edition: "APSA Style Manual",
    sampleInText: "(Chen and Patel 2024, 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. 2024. \"Title of Article.\" American Political Science Review 12 (3): 45-62.",
    description:
      "Author-date parentheticals aligned with Chicago A-D, alphabetical References list, 1\" margins double-spaced.",
  }),
  asa: makeStyle({
    id: "asa",
    name: "ASA (American Sociological Association)",
    shortName: "ASA",
    badge: "ASA",
    rulePrefix: "ASA",
    styleGroup: "author-date",
    discipline: "Sociology and social policy",
    edition: "7th ed. (2022)",
    runningHeadRequired: true,
    sampleInText: "(Chen and Patel 2024:48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. 2024. \"Title of Article.\" American Sociological Review 12(3):45-62.",
    description:
      "Colon before page numbers in parentheses, running head, double-spaced prose, alphabetical References.",
  }),
  cse_ny: makeStyle({
    id: "cse_ny",
    name: "CSE (Name-Year)",
    shortName: "CSE Name-Year",
    badge: "CSE NY",
    rulePrefix: "CSENY",
    styleGroup: "author-date",
    discipline: "Biology, environmental science, and general sciences",
    edition: "9th ed. (Name-Year)",
    lineSpacing: 1.5,
    sampleInText: "(Chen and Patel 2024)",
    sampleReference:
      "Chen L, Patel R. 2024. Title of article. Journal Name. 12(3):45-62.",
    description:
      "Compact author-year scientific format without punctuation inside initials, alphabetical References list.",
  }),
  gsa: makeStyle({
    id: "gsa",
    name: "GSA (Geological Society of America)",
    shortName: "GSA",
    badge: "GSA",
    rulePrefix: "GSA",
    styleGroup: "author-date",
    discipline: "Geology and earth sciences",
    edition: "GSA Manuscript Guidelines",
    referenceHeading: "REFERENCES CITED",
    sampleInText: "(Chen and Patel, 2024)",
    sampleReference:
      "Chen, L., and Patel, R., 2024, Title of article: GSA Bulletin, v. 12, p. 45-62.",
    description:
      "Author-date with comma before year, volume/page prefixes (v., p.), alphabetical REFERENCES CITED.",
  }),

  // =========================================================================
  // 2. AUTHOR-PAGE, AUTHOR-ONLY & ALPHA-NUMERIC STYLES
  // =========================================================================
  mla9: makeStyle({
    id: "mla9",
    name: "MLA 9th Edition",
    shortName: "MLA 9th",
    badge: "MLA 9",
    rulePrefix: "MLA",
    styleGroup: "author-page",
    discipline: "Literature, English, languages, media studies, and humanities",
    edition: "9th ed. (2021)",
    citationFormat: "author-page",
    referenceHeading: "Works Cited",
    abstractMaxWords: 200,
    sampleInText: "(Chen and Patel 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. \"Title of Article.\" Journal Name, vol. 12, no. 3, 2024, pp. 45-62.",
    description:
      "1\" margins, double-spaced, author-page citations without year, Works Cited with 0.5\" hanging indent.",
  }),
  mhra: makeStyle({
    id: "mhra",
    name: "MHRA (Modern Humanities Research Association)",
    shortName: "MHRA",
    badge: "MHRA",
    rulePrefix: "MHRA",
    styleGroup: "author-page",
    discipline: "Humanities and arts (primarily in the UK)",
    edition: "4th ed. (2024)",
    pageSize: "A4",
    citationFormat: "author-page",
    referenceHeading: "Bibliography",
    sampleInText: "(Chen and Patel, 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel, 'Title of Article', Journal Name, 12.3 (2024), 45-62.",
    description:
      "UK humanities standard with single quotation marks for article titles and alphabetical Bibliography.",
  }),
  cse_cn: makeStyle({
    id: "cse_cn",
    name: "CSE (Citation-Name)",
    shortName: "CSE Cit-Name",
    badge: "CSE CN",
    rulePrefix: "CSECN",
    styleGroup: "author-page",
    discipline: "Sciences (numbered list sorted alphabetically by author)",
    edition: "9th ed. (Citation-Name)",
    lineSpacing: 1.5,
    hangingIndentInches: 0.3,
    citationFormat: "numeric-superscript",
    referenceOrdering: "alphabetical",
    sampleInText: "¹",
    sampleReference:
      "1. Chen L, Patel R. Title of article. Journal Name. 2024;12(3):45-62.",
    description:
      "Superscript numbers pointing to an alphabetically ordered reference list rather than order of appearance.",
  }),

  // =========================================================================
  // 3. NUMERIC & NOTE STYLES: MEDICAL & HEALTH SCIENCES
  // =========================================================================
  ama: makeStyle({
    id: "ama",
    name: "AMA (American Medical Association)",
    shortName: "AMA 11th",
    badge: "AMA",
    rulePrefix: "AMA",
    styleGroup: "medical",
    discipline: "Medicine, health, and clinical research",
    edition: "11th ed. (2020)",
    hangingIndentInches: 0.35,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    pageNumberPosition: "top-right",
    sampleInText: "¹",
    sampleReference:
      "1. Chen L, Patel R. Title of article. JAMA. 2024;12(3):45-62. doi:10.xxxx/xxxxx",
    description:
      "Superscript Arabic numerals placed outside periods and commas, numbered in order of appearance.",
  }),
  vancouver: makeStyle({
    id: "vancouver",
    name: "Vancouver",
    shortName: "Vancouver",
    badge: "VAN",
    rulePrefix: "VAN",
    styleGroup: "medical",
    discipline: "Biomedical journals, medicine, and public health",
    edition: "Vancouver Standard",
    pageSize: "A4",
    pageNumberPosition: "bottom-right",
    hangingIndentInches: 0.35,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    sampleInText: "¹",
    sampleReference:
      "1. Chen L, Patel R. Title of article. Journal Name. 2024;12(3):45-62. doi:10.xxxx/xxxxx",
    description:
      "Biomedical numbering ordered by first appearance, A4 layout, structured abstract up to 250 words.",
  }),
  nlm: makeStyle({
    id: "nlm",
    name: "NLM (National Library of Medicine)",
    shortName: "NLM",
    badge: "NLM",
    rulePrefix: "NLM",
    styleGroup: "medical",
    discipline: "Medical and scientific databases (such as PubMed)",
    edition: "Citing Medicine (2nd ed.)",
    pageNumberPosition: "bottom-right",
    hangingIndentInches: 0.35,
    citationFormat: "numeric-bracket",
    referenceOrdering: "appearance",
    sampleInText: "[1]",
    sampleReference:
      "1. Chen L, Patel R. Title of article. J Med Syst. 2024;12(3):45-62. doi:10.xxxx/xxxxx",
    description:
      "PubMed-aligned abbreviated journal titles, bracketed or numbered sequence ordered by appearance.",
  }),
  icmje: makeStyle({
    id: "icmje",
    name: "ICMJE (Medical Journal Editors)",
    shortName: "ICMJE",
    badge: "ICMJE",
    rulePrefix: "ICMJE",
    styleGroup: "medical",
    discipline: "International clinical and medical journals",
    edition: "ICMJE Recommendations (2024)",
    pageSize: "A4",
    pageNumberPosition: "bottom-right",
    hangingIndentInches: 0.35,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    sampleInText: "¹",
    sampleReference:
      "1. Chen L, Patel R. Title of article. N Engl J Med. 2024;12(3):45-62. doi:10.xxxx/xxxxx",
    description:
      "Aligned with Vancouver for international peer-reviewed medical journals, structured abstract up to 250 words.",
  }),

  // =========================================================================
  // 4. NUMERIC & NOTE STYLES: STEM & TECHNICAL FIELDS
  // =========================================================================
  ieee: makeStyle({
    id: "ieee",
    name: "IEEE Style",
    shortName: "IEEE",
    badge: "IEEE",
    rulePrefix: "IEEE",
    styleGroup: "stem",
    discipline: "Engineering, computer science, and IT",
    edition: "IEEE Editorial Manual (2024)",
    fontSizePt: 10,
    lineSpacing: 1.0,
    marginInches: { top: 0.75, right: 0.625, bottom: 1.0, left: 0.625 },
    columns: 2,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    referenceHeading: "REFERENCES",
    referenceOrdering: "appearance",
    abstractMaxWords: 200,
    headingStyle: "roman-caps",
    sampleInText: "[1]",
    sampleReference:
      "[1] L. Chen and R. Patel, \"Title of article,\" Journal Name, vol. 12, no. 3, pp. 45-62, 2024, doi: 10.xxxx/xxxxx.",
    description:
      "Two-column 10pt single-spaced layout, Roman-numeral H1 headings, bracketed citations [1] by appearance.",
  }),
  acm: makeStyle({
    id: "acm",
    name: "ACM (Association for Computing Machinery)",
    shortName: "ACM",
    badge: "ACM",
    rulePrefix: "ACM",
    category: "venue",
    styleGroup: "stem",
    discipline: "Computer science, HCI, systems, and software engineering",
    edition: "ACM Master Template (sigconf)",
    fontSizePt: 9,
    lineSpacing: 1.0,
    marginInches: { top: 0.75, right: 0.75, bottom: 0.75, left: 0.75 },
    columns: 2,
    runningHeadRequired: true,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    referenceHeading: "REFERENCES",
    referenceOrdering: "alphabetical",
    abstractMaxWords: 200,
    pageLimit: 8,
    wordBudget: 5000,
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] Lina Chen and Raj Patel. 2024. Title of paper. In Proc. ACM Conf. 45-62. https://doi.org/10.xxxx/xxxxx",
    description:
      "8-page limit (5,000 words), two-column 9pt sigconf layout, DOIs required, alphabetical numbered references.",
  }),
  acs: makeStyle({
    id: "acs",
    name: "ACS (American Chemical Society)",
    shortName: "ACS",
    badge: "ACS",
    rulePrefix: "ACS",
    styleGroup: "stem",
    discipline: "Chemistry, materials science, and chemical engineering",
    edition: "ACS Guide to Scholarly Communication",
    fontSizePt: 11,
    lineSpacing: 1.5,
    hangingIndentInches: 0.3,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    sampleInText: "¹",
    sampleReference:
      "(1) Chen, L.; Patel, R. Title of Article. J. Am. Chem. Soc. 2024, 12 (3), 45-62.",
    description:
      "Superscript citations in text with parenthesized numbers in References, semicolon-separated authors.",
  }),
  aip: makeStyle({
    id: "aip",
    name: "AIP (American Institute of Physics)",
    shortName: "AIP",
    badge: "AIP",
    rulePrefix: "AIP",
    styleGroup: "stem",
    discipline: "Physics and applied physics",
    edition: "AIP Style Manual",
    fontSizePt: 10,
    lineSpacing: 1.0,
    columns: 2,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    headingStyle: "roman-caps",
    sampleInText: "¹",
    sampleReference:
      "1. L. Chen and R. Patel, Appl. Phys. Lett. 12, 45 (2024).",
    description:
      "Two-column physics layout, superscript numeric citations, abbreviated journal names with bold volume numbers.",
  }),
  ams: makeStyle({
    id: "ams",
    name: "AMS (American Mathematical Society)",
    shortName: "AMS",
    badge: "AMS",
    rulePrefix: "AMS",
    styleGroup: "stem",
    discipline: "Pure and applied mathematics",
    edition: "AMS Style Guide",
    fontSizePt: 10,
    lineSpacing: 1.15,
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    referenceOrdering: "alphabetical",
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] L. Chen and R. Patel, Title of article, Trans. Amer. Math. Soc. 12 (2024), no. 3, 45-62.",
    description:
      "Bracketed numeric citations pointing to an alphabetically ordered mathematics bibliography.",
  }),
  asce: makeStyle({
    id: "asce",
    name: "ASCE (American Society of Civil Engineers)",
    shortName: "ASCE",
    badge: "ASCE",
    rulePrefix: "ASCE",
    styleGroup: "stem",
    discipline: "Civil, structural, and environmental engineering",
    edition: "ASCE Author Guide",
    fontSizePt: 11,
    lineSpacing: 1.5,
    referenceOrdering: "alphabetical",
    headingStyle: "numbered-decimal",
    sampleInText: "(Chen and Patel 2024)",
    sampleReference:
      "Chen, L., and R. Patel. 2024. \"Title of article.\" J. Struct. Eng. 12 (3): 45-62.",
    description:
      "Engineering author-date/reference format with double-spaced review margins and alphabetical References.",
  }),
  asme: makeStyle({
    id: "asme",
    name: "ASME (American Society of Mechanical Engineers)",
    shortName: "ASME",
    badge: "ASME",
    rulePrefix: "ASME",
    styleGroup: "stem",
    discipline: "Mechanical, thermal, and robotics engineering",
    edition: "ASME Journal Guidelines",
    fontSizePt: 10,
    lineSpacing: 1.0,
    columns: 2,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    referenceOrdering: "appearance",
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] Chen, L., and Patel, R., 2024, \"Title of Article,\" J. Mech. Des., 12(3), p. 45-62.",
    description:
      "Two-column mechanical engineering format, bracketed citations [1] in order of appearance.",
  }),
  cse_cs: makeStyle({
    id: "cse_cs",
    name: "CSE (Citation-Sequence)",
    shortName: "CSE Cit-Seq",
    badge: "CSE CS",
    rulePrefix: "CSECS",
    styleGroup: "stem",
    discipline: "General sciences (numbered strictly by order of appearance)",
    edition: "9th ed. (Citation-Sequence)",
    lineSpacing: 1.5,
    hangingIndentInches: 0.3,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    sampleInText: "¹",
    sampleReference:
      "1. Chen L, Patel R. Title of article. Journal Name. 2024;12(3):45-62.",
    description:
      "Superscript numbers assigned in exact order of first appearance in the manuscript body.",
  }),

  // =========================================================================
  // 5. HUMANITIES, HISTORY & LAW (Notes, Bibliography & Legal)
  // =========================================================================
  chicago17: makeStyle({
    id: "chicago17",
    name: "Chicago (Notes & Bibliography)",
    shortName: "Chicago N&B",
    badge: "CHI NB",
    rulePrefix: "CHI",
    styleGroup: "humanities-law",
    discipline: "History, fine arts, philosophy, and religion",
    edition: "17th ed. (Notes & Bib)",
    citationFormat: "notes-bib",
    referenceHeading: "Bibliography",
    headingStyle: "title-bold-center",
    sampleInText: "(Chen and Patel 2024, 48)",
    sampleReference:
      "Chen, Lina, and Raj Patel. \"Title of Article.\" Journal Name 12, no. 3 (2024): 45-62.",
    description:
      "1\" margins, double-spaced prose, notes and alphabetical Bibliography with 0.5\" hanging indent.",
  }),
  turabian_nb: makeStyle({
    id: "turabian_nb",
    name: "Turabian (Notes & Bibliography)",
    shortName: "Turabian N&B",
    badge: "TUR NB",
    rulePrefix: "TURNB",
    styleGroup: "humanities-law",
    discipline: "Student theses and papers in history, arts, and humanities",
    edition: "9th ed. (Notes & Bib)",
    citationFormat: "notes-bib",
    referenceHeading: "Bibliography",
    headingStyle: "title-bold-center",
    sampleInText: "¹",
    sampleReference:
      "Chen, Lina, and Raj Patel. \"Title of Article.\" Journal Name 12, no. 3 (2024): 45-62.",
    description:
      "Student version of Chicago Notes & Bibliography with clean thesis heading hierarchy.",
  }),
  bluebook: makeStyle({
    id: "bluebook",
    name: "Bluebook (US Legal)",
    shortName: "Bluebook",
    badge: "BLUE",
    rulePrefix: "BLUE",
    styleGroup: "humanities-law",
    discipline: "Primary legal citation system in the United States",
    edition: "21st ed.",
    citationFormat: "numeric-superscript",
    referenceHeading: "Table of Authorities",
    requireDoi: false,
    sampleInText: "¹",
    sampleReference:
      "Lina Chen & Raj Patel, Title of Article, 12 Harv. L. Rev. 45, 48 (2024).",
    description:
      "US legal footnote style with volume, abbreviated reporter/law review, starting page, and pincite.",
  }),
  alwd: makeStyle({
    id: "alwd",
    name: "ALWD Guide to Legal Citation",
    shortName: "ALWD",
    badge: "ALWD",
    rulePrefix: "ALWD",
    styleGroup: "humanities-law",
    discipline: "Alternative US legal writing and law school citation guide",
    edition: "7th ed.",
    citationFormat: "numeric-superscript",
    referenceHeading: "Table of Authorities",
    requireDoi: false,
    sampleInText: "¹",
    sampleReference:
      "Lina Chen & Raj Patel, Title of Article, 12 J. Legal Stud. 45 (2024).",
    description:
      "Pedagogical US legal citation standard compatible with Bluebook footnote formatting.",
  }),
  oscola: makeStyle({
    id: "oscola",
    name: "OSCOLA (UK & Commonwealth Law)",
    shortName: "OSCOLA",
    badge: "OSCOLA",
    rulePrefix: "OSCL",
    styleGroup: "humanities-law",
    discipline: "Law in the UK and Commonwealth jurisdictions",
    edition: "4th ed.",
    pageSize: "A4",
    lineSpacing: 1.5,
    citationFormat: "numeric-superscript",
    referenceHeading: "Bibliography",
    requireDoi: false,
    sampleInText: "¹",
    sampleReference:
      "Chen L and Patel R, 'Title of Article' (2024) 12 OJLS 45.",
    description:
      "Minimal punctuation UK legal footnotes on A4 paper with alphabetical Bibliography and cases list.",
  }),
  mcgill: makeStyle({
    id: "mcgill",
    name: "McGill Guide (Canadian Law)",
    shortName: "McGill",
    badge: "MCGILL",
    rulePrefix: "MCGL",
    styleGroup: "humanities-law",
    discipline: "Law and legal scholarship in Canada",
    edition: "10th ed.",
    citationFormat: "numeric-superscript",
    referenceHeading: "Bibliography",
    requireDoi: false,
    sampleInText: "¹",
    sampleReference:
      "Lina Chen & Raj Patel, \"Title of Article\" (2024) 12:3 McGill LJ 45.",
    description:
      "Bilingual-ready Canadian legal citation guide with volume:issue notation and footnotes.",
  }),
  aglc: makeStyle({
    id: "aglc",
    name: "AGLC (Australian Guide to Legal Citation)",
    shortName: "AGLC 4th",
    badge: "AGLC",
    rulePrefix: "AGLC",
    styleGroup: "humanities-law",
    discipline: "Law in Australia",
    edition: "4th ed.",
    pageSize: "A4",
    citationFormat: "numeric-superscript",
    referenceHeading: "Bibliography",
    requireDoi: false,
    sampleInText: "¹",
    sampleReference:
      "Chen, Lina and Raj Patel, 'Title of Article' (2024) 12(3) Melbourne University Law Review 45.",
    description:
      "Australian legal footnote style on A4 paper with unpunctuated abbreviations and Bibliography.",
  }),
  sbl: makeStyle({
    id: "sbl",
    name: "SBL (Society of Biblical Literature)",
    shortName: "SBL 2nd",
    badge: "SBL",
    rulePrefix: "SBL",
    styleGroup: "humanities-law",
    discipline: "Religious studies, theology, and biblical scholarship",
    edition: "2nd ed.",
    citationFormat: "notes-bib",
    referenceHeading: "Bibliography",
    headingStyle: "title-bold-center",
    sampleInText: "¹",
    sampleReference:
      "Chen, Lina, and Raj Patel. \"Title of Article.\" JBL 12 (2024): 45-62.",
    description:
      "Footnote and Bibliography standard for biblical and theological scholarship.",
  }),

  // =========================================================================
  // 6. JOURNAL & CONFERENCE VENUE PRESETS
  // =========================================================================
  neurips: makeStyle({
    id: "neurips",
    name: "NeurIPS (Conference)",
    shortName: "NeurIPS",
    badge: "NeurIPS",
    rulePrefix: "NIPS",
    category: "venue",
    styleGroup: "venue",
    discipline: "Machine learning and AI research",
    edition: "NeurIPS 2025/2026 Style",
    fontSizePt: 10,
    lineSpacing: 1.0,
    marginInches: { top: 1.0, right: 1.5, bottom: 1.0, left: 1.5 },
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    referenceOrdering: "appearance",
    requireDoi: false,
    pageLimit: 9,
    wordBudget: 5500,
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] L. Chen and R. Patel. Title of paper. In Advances in Neural Information Processing Systems, 2024.",
    description:
      "9-page main text limit (5,500 words), 10pt single-spaced single column (5.5\" width), bracketed citations.",
  }),
  acl: makeStyle({
    id: "acl",
    name: "ACL / EMNLP",
    shortName: "ACL / EMNLP",
    badge: "ACL",
    rulePrefix: "ACL",
    category: "venue",
    styleGroup: "venue",
    discipline: "Computational linguistics and NLP",
    edition: "ACL Rolling Review (2025)",
    fontSizePt: 11,
    lineSpacing: 1.0,
    marginInches: { top: 0.98, right: 0.98, bottom: 0.98, left: 0.98 },
    pageSize: "A4",
    columns: 2,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    requireDoi: false,
    abstractMaxWords: 200,
    pageLimit: 8,
    wordBudget: 4800,
    headingStyle: "numbered-decimal",
    tableCaptionPosition: "below",
    sampleInText: "(Chen and Patel, 2024)",
    sampleReference:
      "Lina Chen and Raj Patel. 2024. Title of paper. In Proceedings of ACL, pages 45-62.",
    description:
      "8-page long-paper limit (4,800 words), A4 two-column 11pt, author-date citations, mandatory Limitations section.",
  }),
  lncs: makeStyle({
    id: "lncs",
    name: "Springer LNCS",
    shortName: "Springer LNCS",
    badge: "LNCS",
    rulePrefix: "LNCS",
    category: "venue",
    styleGroup: "venue",
    discipline: "Computer science, security, and engineering",
    edition: "Springer LNCS Guidelines",
    fontSizePt: 10,
    lineSpacing: 1.0,
    pageSize: "A4",
    runningHeadRequired: true,
    runningHeadMaxChars: 48,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    pageLimit: 12,
    wordBudget: 4500,
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "1. Chen, L., Patel, R.: Title of paper. In: LNCS, vol. 14200, pp. 45-62. Springer (2024).",
    description:
      "12-page limit (4,500 words), A4 single-column 10pt, running title, numbered bracket citations.",
  }),
  elsevier: makeStyle({
    id: "elsevier",
    name: "Elsevier Journal",
    shortName: "Elsevier",
    badge: "Elsevier",
    rulePrefix: "ELSV",
    category: "venue",
    styleGroup: "venue",
    discipline: "Physical, medical, and life sciences",
    edition: "Elsevier elsarticle Guide",
    lineSpacing: 1.5,
    pageSize: "A4",
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.3,
    citationFormat: "numeric-bracket",
    referenceOrdering: "appearance",
    pageLimit: 10,
    wordBudget: 8000,
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] L. Chen, R. Patel, Title of article, Journal Name 12 (2024) 45-62. https://doi.org/10.xxxx/xxxxx.",
    description:
      "10-page / 8,000-word manuscript target, A4 1.5-spaced review layout, DOIs required.",
  }),
  nature: makeStyle({
    id: "nature",
    name: "Nature Article",
    shortName: "Nature",
    badge: "Nature",
    rulePrefix: "NAT",
    category: "venue",
    styleGroup: "venue",
    discipline: "Multidisciplinary natural sciences",
    edition: "Nature Portfolio Format",
    fontFamily: "Arial",
    fontSizePt: 10,
    lineSpacing: 1.15,
    marginInches: { top: 0.75, right: 0.75, bottom: 0.75, left: 0.75 },
    pageSize: "A4",
    columns: 2,
    pageNumberPosition: "bottom-right",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-superscript",
    referenceOrdering: "appearance",
    abstractMaxWords: 200,
    pageLimit: 5,
    wordBudget: 3000,
    sampleInText: "¹",
    sampleReference:
      "1. Chen, L. & Patel, R. Title of article. Nature 620, 45-62 (2024).",
    description:
      "Strict 3,000-word / 5-page Article target, superscript citations, concise summary paragraph.",
  }),
  arxiv: makeStyle({
    id: "arxiv",
    name: "arXiv Preprint",
    shortName: "arXiv",
    badge: "arXiv",
    rulePrefix: "ARX",
    category: "venue",
    styleGroup: "venue",
    discipline: "CS, physics, math, and quantitative biology",
    edition: "arXiv Standard Preprint",
    fontSizePt: 10,
    lineSpacing: 1.0,
    pageNumberPosition: "bottom-center",
    hangingIndentInches: 0.25,
    citationFormat: "numeric-bracket",
    requireDoi: false,
    abstractMaxWords: 300,
    pageLimit: 12,
    wordBudget: 7500,
    headingStyle: "numbered-decimal",
    sampleInText: "[1]",
    sampleReference:
      "[1] L. Chen and R. Patel. Title of preprint. arXiv preprint arXiv:2401.00001, 2024.",
    description:
      "12-page recommended preprint (7,500 words), clean single-column Letter, abstract up to 300 words.",
  }),
};

export const STYLE_LIST: StyleRuleSpec[] = Object.values(STYLE_GUIDES);

export const STYLE_GROUP_LABELS: Record<StyleGroup, string> = {
  "author-date": "Author-Date",
  "author-page": "Author-Page & Alpha-Numeric",
  medical: "Medical & Health Sciences",
  stem: "STEM & Technical",
  "humanities-law": "Humanities, History & Law",
  venue: "Journal & Conference Venues",
};

export const CORE_STYLE_LIST: StyleRuleSpec[] = STYLE_LIST.filter(
  (s) => s.styleGroup !== "venue"
);
export const VENUE_LIST: StyleRuleSpec[] = STYLE_LIST.filter(
  (s) => s.category === "venue"
);

export const STYLE_BY_GROUP: Record<Exclude<StyleGroup, "venue">, StyleRuleSpec[]> = {
  "author-date": STYLE_LIST.filter((s) => s.styleGroup === "author-date"),
  "author-page": STYLE_LIST.filter((s) => s.styleGroup === "author-page"),
  medical: STYLE_LIST.filter((s) => s.styleGroup === "medical"),
  stem: STYLE_LIST.filter((s) => s.styleGroup === "stem"),
  "humanities-law": STYLE_LIST.filter((s) => s.styleGroup === "humanities-law"),
};

/** Compact showcase list for the landing page interactive preview */
export const FEATURED_STYLE_LIST: StyleRuleSpec[] = [
  STYLE_GUIDES.apa7,
  STYLE_GUIDES.mla9,
  STYLE_GUIDES.ieee,
  STYLE_GUIDES.chicago17,
  STYLE_GUIDES.harvard,
  STYLE_GUIDES.vancouver,
];

export function resolveStyleSpec(
  styleId: StyleId,
  customOverrides?: Partial<StyleRuleSpec>,
  templateName?: string
): StyleRuleSpec {
  const base =
    styleId === "custom" ? STYLE_GUIDES.apa7 : STYLE_GUIDES[styleId] ?? STYLE_GUIDES.apa7;
  if (!customOverrides) return base;
  return {
    ...base,
    ...customOverrides,
    id: styleId,
    name: styleId === "custom" ? templateName || "Custom University Template" : base.name,
    shortName: styleId === "custom" ? templateName || "Custom Template" : base.shortName,
    badge: styleId === "custom" ? "CUSTOM" : base.badge,
    marginInches: {
      ...base.marginInches,
      ...(customOverrides.marginInches ?? {}),
    },
  };
}

export interface PaperTypeSpec {
  id: PaperType;
  label: string;
  shortLabel: string;
  description: string;
  requiredSections: { key: string; label: string; aliases: string[]; templateText: string }[];
  recommendedAbstractMax?: number;
}

export const PAPER_TYPES: Record<PaperType, PaperTypeSpec> = {
  imrad: {
    id: "imrad",
    label: "Empirical Study (IMRaD)",
    shortLabel: "Empirical (IMRaD)",
    description: "Original research with Introduction, Method, Results, and Discussion.",
    requiredSections: [
      {
        key: "introduction",
        label: "Introduction",
        aliases: ["introduction", "background", "overview"],
        templateText:
          "[TODO: State the empirical problem, summarize prior literature, and specify testable research hypotheses.]",
      },
      {
        key: "method",
        label: "Methods",
        aliases: ["method", "methods", "methodology", "materials and methods"],
        templateText:
          "[TODO: Detail study design, participant sampling criteria, instruments, and statistical analysis plan.]",
      },
      {
        key: "results",
        label: "Results",
        aliases: ["results", "findings", "empirical findings"],
        templateText:
          "[TODO: Present primary outcome measures, effect sizes, confidence intervals, and hypothesis tests without interpretation.]",
      },
      {
        key: "discussion",
        label: "Discussion",
        aliases: ["discussion", "interpretation"],
        templateText:
          "[TODO: Interpret key findings relative to prior studies and note theoretical or practical implications.]",
      },
      {
        key: "limitations",
        label: "Limitations",
        aliases: ["limitation", "limitations", "threats to validity"],
        templateText:
          "[TODO: Outline key methodological limitations, sample constraints, and directions for future replication.]",
      },
      {
        key: "conclusion",
        label: "Conclusion",
        aliases: ["conclusion", "conclusions", "concluding remarks"],
        templateText:
          "[TODO: Synthesize the principal empirical contribution in one concise paragraph.]",
      },
    ],
  },
  literature_review: {
    id: "literature_review",
    label: "Literature Review",
    shortLabel: "Lit Review",
    description: "Systematic or narrative synthesis with explicit search protocol.",
    requiredSections: [
      {
        key: "introduction",
        label: "Introduction",
        aliases: ["introduction", "rationale", "scope"],
        templateText: "[TODO: Define the review scope, motivation, and guiding research questions.]",
      },
      {
        key: "search_strategy",
        label: "Search Strategy & Selection Criteria",
        aliases: ["search strategy", "methodology", "prisma", "selection criteria", "review protocol"],
        templateText:
          "[TODO: Specify databases queried, date window, Boolean search strings, and inclusion/exclusion criteria (PRISMA).]",
      },
      {
        key: "synthesis",
        label: "Thematic Synthesis",
        aliases: ["synthesis", "themes", "thematic analysis", "results", "findings"],
        templateText:
          "[TODO: Organize primary studies into thematic clusters, highlighting consensus and methodological divergence.]",
      },
      {
        key: "gaps",
        label: "Research Gaps & Discussion",
        aliases: ["discussion", "gaps", "research gaps", "future work"],
        templateText:
          "[TODO: Identify unresolved empirical gaps and propose a prioritized agenda for future research.]",
      },
      {
        key: "conclusion",
        label: "Conclusion",
        aliases: ["conclusion", "conclusions"],
        templateText: "[TODO: Summarize the overarching state of evidence in the reviewed domain.]",
      },
    ],
  },
  case_study: {
    id: "case_study",
    label: "Case Study",
    shortLabel: "Case Study",
    description: "In-depth contextual investigation of an individual site, cohort, or system.",
    requiredSections: [
      {
        key: "introduction",
        label: "Introduction",
        aliases: ["introduction", "background"],
        templateText: "[TODO: Introduce the focal case and explain its broader scholarly significance.]",
      },
      {
        key: "context",
        label: "Case Context",
        aliases: ["case context", "context", "setting", "case presentation"],
        templateText: "[TODO: Describe the organizational, clinical, or institutional setting and timeline.]",
      },
      {
        key: "analysis",
        label: "Data Collection & Analysis",
        aliases: ["method", "methods", "analysis", "data collection"],
        templateText: "[TODO: Document qualitative/quantitative evidence sources and analytical triangulation.]",
      },
      {
        key: "discussion",
        label: "Discussion & Transferability",
        aliases: ["discussion", "implications", "lessons learned"],
        templateText: "[TODO: Discuss transferable lessons, boundary conditions, and limitations.]",
      },
      {
        key: "conclusion",
        label: "Conclusion",
        aliases: ["conclusion", "conclusions"],
        templateText: "[TODO: Conclude with actionable implications for researchers and practitioners.]",
      },
    ],
  },
  thesis: {
    id: "thesis",
    label: "Thesis / Dissertation",
    shortLabel: "Thesis",
    description: "Long-form graduate manuscript with Literature Review and Ethics.",
    requiredSections: [
      {
        key: "introduction",
        label: "Introduction",
        aliases: ["introduction", "chapter 1"],
        templateText: "[TODO: Present the problem statement, significance, and thesis roadmap.]",
      },
      {
        key: "lit_review",
        label: "Literature Review",
        aliases: ["literature review", "related work", "theoretical framework"],
        templateText: "[TODO: Critically synthesize theoretical foundations and empirical precedents.]",
      },
      {
        key: "method",
        label: "Methodology",
        aliases: ["methodology", "methods", "research design"],
        templateText: "[TODO: Justify methodological paradigm, sampling strategy, and instrumentation.]",
      },
      {
        key: "results",
        label: "Results",
        aliases: ["results", "findings"],
        templateText: "[TODO: Report analytical findings with structured tables and figures.]",
      },
      {
        key: "discussion",
        label: "Discussion & Limitations",
        aliases: ["discussion", "limitations"],
        templateText: "[TODO: Critically evaluate findings, theoretical contributions, and limitations.]",
      },
      {
        key: "conclusion",
        label: "Conclusion",
        aliases: ["conclusion", "conclusions"],
        templateText: "[TODO: Consolidate core contributions and recommendations for future scholarship.]",
      },
    ],
  },
  conference: {
    id: "conference",
    label: "Conference Paper",
    shortLabel: "Conference",
    description: "Compact peer-reviewed proceedings paper (typically IEEE/ACM format).",
    requiredSections: [
      {
        key: "introduction",
        label: "Introduction",
        aliases: ["introduction", "overview"],
        templateText: "[TODO: Motivate the problem and enumerate 2-3 concrete paper contributions.]",
      },
      {
        key: "related_work",
        label: "Related Work",
        aliases: ["related work", "background", "prior work"],
        templateText: "[TODO: Position this contribution directly against state-of-the-art baselines.]",
      },
      {
        key: "method",
        label: "Proposed Method",
        aliases: ["method", "methods", "system design", "architecture", "approach"],
        templateText: "[TODO: Formalize the algorithm, architecture, or experimental protocol.]",
      },
      {
        key: "evaluation",
        label: "Experiments & Results",
        aliases: ["experiments", "evaluation", "results", "empirical evaluation"],
        templateText: "[TODO: Report benchmark datasets, baselines, ablation studies, and runtime metrics.]",
      },
      {
        key: "conclusion",
        label: "Conclusion",
        aliases: ["conclusion", "conclusions"],
        templateText: "[TODO: Summarize empirical gains and immediate next steps.]",
      },
    ],
    recommendedAbstractMax: 200,
  },
};

export const PAPER_TYPE_LIST = Object.values(PAPER_TYPES);

/** Format a section heading string according to the active style guide */
export function formatHeadingLabel(
  heading: string,
  index: number,
  level: number,
  style: StyleRuleSpec
): string {
  const clean = heading.replace(/^([IVX]+\.\s*|\d+(\.\d+)*\.?\s*)/i, "").trim();
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  if (style.headingStyle === "roman-caps" && level === 1) {
    return `${roman[index] ?? index + 1}. ${clean.toUpperCase()}`;
  }
  if (style.headingStyle === "numbered-decimal") {
    return `${index + 1}. ${clean}`;
  }
  return clean;
}

/** Format an in-text citation snippet according to the active style guide */
export function formatCitationSnippet(
  authorLast: string,
  year: string,
  style: StyleRuleSpec,
  numericIndex = 1
): string {
  const cleanAuthor = authorLast.replace(/,$/, "");
  switch (style.citationFormat) {
    case "numeric-bracket":
      return `[${numericIndex}]`;
    case "numeric-superscript":
      return `${numericIndex}`;
    case "author-page":
      return style.id === "mhra" ? `(${cleanAuthor}, 42)` : `(${cleanAuthor} 42)`;
    case "notes-bib":
      return `(${cleanAuthor} ${year})`;
    case "author-date":
    default:
      if (style.id === "aaa" || style.id === "asa") return `(${cleanAuthor} ${year}:42)`;
      if (
        style.id === "chicago_ad" ||
        style.id === "turabian_ad" ||
        style.id === "apsa" ||
        style.id === "cse_ny" ||
        style.id === "asce"
      ) {
        return `(${cleanAuthor} ${year})`;
      }
      return `(${cleanAuthor}, ${year})`;
  }
}

/** Format a reference entry string according to the active style guide */
export function formatReferenceEntry(
  ref: {
    authors: string;
    year: string;
    title: string;
    venue: string;
    volumeIssuePages?: string;
    doi?: string;
  },
  index: number,
  style: StyleRuleSpec
): string {
  const vip = ref.volumeIssuePages ? `, ${ref.volumeIssuePages}` : "";
  const doiApa = ref.doi ? ` https://doi.org/${ref.doi}` : "";
  const doiIeee = ref.doi ? `, doi: ${ref.doi}.` : ".";
  switch (style.id) {
    case "ieee":
      return `[${index + 1}] ${ref.authors}, "${ref.title}," ${ref.venue}${vip}, ${ref.year}${doiIeee}`;
    case "asme":
      return `[${index + 1}] ${ref.authors}, ${ref.year}, "${ref.title}," ${ref.venue}${vip}.${doiApa}`;
    case "neurips":
    case "acm":
    case "ams":
    case "arxiv":
      return `[${index + 1}] ${ref.authors}. ${ref.title}. ${ref.venue}${vip}, ${ref.year}.${doiApa}`;
    case "lncs":
      return `${index + 1}. ${ref.authors}: ${ref.title}. In: ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "elsevier":
      return `[${index + 1}] ${ref.authors}, ${ref.title}, ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "nature":
      return `${index + 1}. ${ref.authors} ${ref.title}. ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "acs":
      return `(${index + 1}) ${ref.authors} ${ref.title}. ${ref.venue} ${ref.year}${vip}.${doiApa}`;
    case "aip":
      return `${index + 1}. ${ref.authors}, ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "ama":
    case "vancouver":
    case "icmje":
    case "nlm":
    case "cse_cn":
    case "cse_cs":
      return `${index + 1}. ${ref.authors}. ${ref.title}. ${ref.venue}. ${ref.year};${ref.volumeIssuePages ?? "1(1):1-10"}.${ref.doi ? ` doi:${ref.doi}` : ""}`;
    case "bluebook":
    case "alwd":
      return `${index + 1}. ${ref.authors}, ${ref.title}, ${ref.venue}${vip} (${ref.year}).`;
    case "oscola":
    case "aglc":
      return `${index + 1}. ${ref.authors}, '${ref.title}' (${ref.year}) ${ref.venue}${vip}.`;
    case "mcgill":
      return `${index + 1}. ${ref.authors}, "${ref.title}" (${ref.year}) ${ref.venue}${vip}.`;
    case "mla9":
      return `${ref.authors}. "${ref.title}." ${ref.venue}${vip}, ${ref.year}.${ref.doi ? ` https://doi.org/${ref.doi}.` : ""}`;
    case "mhra":
      return `${ref.authors}, '${ref.title}', ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "chicago17":
    case "turabian_nb":
    case "sbl":
      return `${ref.authors}. "${ref.title}." ${ref.venue}${vip} (${ref.year}).${doiApa}`;
    case "chicago_ad":
    case "turabian_ad":
    case "aaa":
    case "apsa":
    case "asa":
    case "asce":
      return `${ref.authors}. ${ref.year}. "${ref.title}." ${ref.venue}${vip}.${doiApa}`;
    case "cse_ny":
      return `${ref.authors}. ${ref.year}. ${ref.title}. ${ref.venue}${vip}.${doiApa}`;
    case "gsa":
      return `${ref.authors}, ${ref.year}, ${ref.title}: ${ref.venue}${vip}.${doiApa}`;
    case "acl":
      return `${ref.authors}. ${ref.year}. ${ref.title}. In ${ref.venue}${vip}.${doiApa}`;
    case "harvard":
      return `${ref.authors} (${ref.year}) '${ref.title}', ${ref.venue}${vip}.${doiApa}`;
    case "apa7":
    case "custom":
    default:
      return `${ref.authors} (${ref.year}). ${ref.title}. ${ref.venue}${vip}.${doiApa}`;
  }
}
