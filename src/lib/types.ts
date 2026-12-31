export type StyleGroup =
  | "author-date"
  | "author-page"
  | "medical"
  | "stem"
  | "humanities-law"
  | "venue";

export type StyleId =
  | "apa7"
  | "harvard"
  | "chicago_ad"
  | "turabian_ad"
  | "aaa"
  | "apsa"
  | "asa"
  | "cse_ny"
  | "gsa"
  | "mla9"
  | "mhra"
  | "cse_cn"
  | "ama"
  | "vancouver"
  | "nlm"
  | "icmje"
  | "ieee"
  | "acm"
  | "acs"
  | "aip"
  | "ams"
  | "asce"
  | "asme"
  | "cse_cs"
  | "chicago17"
  | "turabian_nb"
  | "bluebook"
  | "alwd"
  | "oscola"
  | "mcgill"
  | "aglc"
  | "sbl"
  | "neurips"
  | "acl"
  | "lncs"
  | "elsevier"
  | "nature"
  | "arxiv"
  | "custom";

export type PaperType =
  | "imrad"
  | "literature_review"
  | "case_study"
  | "thesis"
  | "conference";

export type IssueLayer = 1 | 2 | 3;

export type IssueSeverity = "critical" | "warning" | "suggestion";

export type IssueStatus = "pending" | "accepted" | "rejected";

export type CrossrefStatus =
  | "verified"
  | "missing_doi"
  | "unverified"
  | "mismatch"
  | "retracted"
  | "pending";

export interface DocumentBlock {
  id: string;
  type: "paragraph" | "table" | "figure" | "quote" | "equation";
  text: string;
  caption?: string;
  label?: string;
  /** Optional raw rows for table blocks */
  rows?: string[][];
}

export interface DocumentSection {
  id: string;
  heading: string;
  level: 1 | 2 | 3 | 4 | 5;
  blocks: DocumentBlock[];
}

export interface CitationOccurrence {
  id: string;
  raw: string;
  /** Normalized key for 1-to-1 matching (e.g. "vaswani-2017") */
  authorLast: string;
  year: string;
  numericIndex?: number;
  blockId: string;
  sectionId: string;
  locked: boolean;
}

export interface ReferenceEntry {
  id: string;
  raw: string;
  authors: string;
  authorLast: string;
  year: string;
  title: string;
  venue: string;
  volumeIssuePages?: string;
  doi?: string;
  crossrefStatus: CrossrefStatus;
  crossrefMessage?: string;
  crossrefTitle?: string;
  locked: boolean;
}

export interface DocumentMetadata {
  sourceFilename: string;
  sourceFormat: "docx" | "pdf" | "tex" | "paste" | "sample";
  fontFamily: string;
  fontSizePt: number;
  lineSpacing: number;
  marginInches: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  pageSize: "Letter" | "A4";
  hasRunningHead: boolean;
  hasPageNumbers: boolean;
  pageNumberPosition?: "top-right" | "bottom-center" | "bottom-right" | "none";
  hasHangingIndent: boolean;
  columns: 1 | 2;
  wordCount: number;
}

export interface DocumentAST {
  id: string;
  title: string;
  authors: string[];
  affiliation: string;
  courseOrVenue?: string;
  date?: string;
  runningHead: string;
  abstract: string;
  keywords: string[];
  sections: DocumentSection[];
  citations: CitationOccurrence[];
  references: ReferenceEntry[];
  metadata: DocumentMetadata;
  /** Optional list of technical terms explicitly locked from AI edits */
  lockedTerms: string[];
}

export interface StyleRuleSpec {
  id: StyleId;
  name: string;
  shortName: string;
  badge: string;
  rulePrefix?: string;
  category?: "style" | "venue";
  styleGroup?: StyleGroup;
  discipline: string;
  edition: string;
  fontFamily: string;
  fontSizePt: number;
  lineSpacing: number;
  marginInches: { top: number; right: number; bottom: number; left: number };
  pageSize: "Letter" | "A4";
  columns: 1 | 2;
  runningHeadRequired: boolean;
  runningHeadMaxChars: number;
  pageNumberPosition: "top-right" | "bottom-center" | "bottom-right";
  hangingIndentInches: number;
  citationFormat: "author-date" | "author-page" | "numeric-bracket" | "numeric-superscript" | "notes-bib";
  referenceHeading: string;
  referenceOrdering: "alphabetical" | "appearance";
  requireDoi: boolean;
  abstractMaxWords: number;
  /** Optional main-text page and word budget (primarily for conference/journal venues) */
  pageLimit?: number;
  wordBudget?: number;
  /** APA 7th omits leading zero before bounded decimals (p < .001); Nature/IEEE require it (p < 0.001) */
  leadingZeroStats?: "omit" | "require";
  /** Whether statistical symbols (p, t, F, d) should be italicized */
  italicizeStatSymbols?: boolean;
  headingStyle: "title-bold-center" | "roman-caps" | "title-bold-left" | "numbered-decimal";
  tableCaptionPosition: "above" | "below";
  figureCaptionPosition: "above" | "below";
  sampleInText: string;
  sampleReference: string;
  description: string;
}

export interface RuleSource {
  type: "preset" | "custom_template";
  styleId: StyleId;
  templateName?: string;
  extractedAt?: string;
  customOverrides?: Partial<StyleRuleSpec>;
}

export interface AuditError {
  id: string;
  layer: IssueLayer;
  severity: IssueSeverity;
  section: string;
  rule: string;
  rule_title: string;
  original_snippet: string;
  fixed_snippet: string;
  reason: string;
  /** Block or section ID to highlight/scroll to in split-screen panes */
  target_id?: string;
  /** Metadata key if it's a document-wide formatting fix */
  meta_fix?: {
    kind:
      | "font"
      | "margin"
      | "spacing"
      | "running_head"
      | "page_numbers"
      | "hanging_indent"
      | "heading_hierarchy"
      | "reference_heading"
      | "add_section"
      | "abstract_trim"
      | "citation_style"
      | "add_doi"
      | "tone"
      | "caption"
      | "missing_reference"
      | "uncited_reference";
    value?: unknown;
  };
  /** Guarantees citations/technical terms are not destructively rewritten */
  citation_safe_locked?: boolean;
  status: IssueStatus;
}

export interface AuditResponse {
  score: number;
  baseline_score: number;
  summary: string;
  errors: AuditError[];
  updated_ast: DocumentAST;
  style_id: StyleId;
  paper_type: PaperType;
  rule_source: RuleSource;
  engine: "local-rules" | "heuristic-mock" | "llm-live";
  deep_check_status?: "disabled" | "no_key" | "completed" | "error";
  deep_check_message?: string;
  crossref_checked: boolean;
  generated_at: string;
  layer_scores: {
    layer1: number;
    layer2: number;
    layer3: number;
  };
}

export interface WorkspaceState {
  ast: DocumentAST;
  audit: AuditResponse;
  ruleSource: RuleSource;
  paperType: PaperType;
  styleSpec: StyleRuleSpec;
  savedAt: string;
}
