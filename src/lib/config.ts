/**
 * Application brand, defaults, and feature flags.
 *
 * Future-proofing: The app is 100% free and open with no login or paywall.
 * Flip ENABLE_PAYWALL or ENABLE_AUTH later without refactoring UI/API flows.
 */
export const APP_NAME = "PaperPill";
export const APP_TAGLINE =
  "Format messy drafts into submission-ready papers in 60 seconds. 100% free.";

export const FEATURE_FLAGS = {
  /** Keep false for completely free, no-paywall access */
  ENABLE_PAYWALL: false,
  /** Optional auth gate for saved cloud history in the future */
  ENABLE_AUTH: false,
  /**
   * Toggle true once you configure an LLM provider key below (OPENAI_API_KEY,
   * GEMINI_API_KEY, or ANTHROPIC_API_KEY) in `.env.local`.
   */
  ENABLE_LIVE_LLM_AUDIT: false,
  /**
   * Toggle true to allow `/api/crossref` to make live HTTPS requests to
   * https://api.crossref.org/works (free polite pool, no API key required).
   */
  ENABLE_LIVE_CROSSREF: true,
  /** Always lock verified citations, DOIs, and technical terms during AI rewrites */
  LOCK_CITATIONS_BY_DEFAULT: true,
} as const;

export const API_CONFIG = {
  /**
   * Placeholder keys (read from process.env on the server only).
   * Insert your real key in `.env.local`:
   *   OPENAI_API_KEY=sk-...
   *   GEMINI_API_KEY=AIza...
   *   ANTHROPIC_API_KEY=sk-ant-...
   *   CROSSREF_CONTACT_EMAIL=you@university.edu
   */
  CROSSREF_BASE_URL: "https://api.crossref.org/works",
  LLM_PROVIDER: (process.env.LLM_PROVIDER ?? "gemini") as
    | "openai"
    | "gemini"
    | "anthropic",
};
