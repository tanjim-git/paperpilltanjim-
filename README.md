PaperPill helps students, researchers, and anyone writing a paper turn a messy draft into a properly formatted document in seconds, right from their phone, for free.

Instead of spending hours fixing tiny formatting rules by hand, you just open your draft and PaperPill:

Finds formatting mistakes for you: Wrong font, bad margins, uneven spacing, broken headings, or messy tables and figures.
Follows the exact rules your school or journal wants: Pick from 38 styles like APA, MLA, IEEE, Harvard, Chicago, or upload your university's own Word template.
Checks your sources: Makes sure every source you mention in the paper is in your reference list (and vice versa), checks if any links or years are wrong, and warns you if a study was retracted.
Re-formats with one tap: Fix mistakes one by one or tap Auto-Fix All, and switch from one style (like APA) to another (like IEEE) instantly.
Lets you make quick edits: Tap the title, summary, or any paragraph to fix wording on the spot.
Gives you ready-to-submit files: Export a clean Word file, a version showing every change made, a report of what was fixed, or files for LaTeX and reference apps like Zotero.
Keeps your work private: No sign-up, no subscription, and your papers stay on your own phone.

# PaperPill | Free Research Paper Formatter & Style Auditor

Format unformatted research drafts (`.docx`, `.pdf`, `.tex`, `.bib`, `.ris`, or pasted text) into submission-ready manuscripts. **100% free, no paywall, no login required, and local-first by default.**

## Highlights

- **38 Style Guides & Venue Presets** (`/guides`):
  - **Author-Date (9)**: APA 7th, Harvard, Chicago (Author-Date), Turabian (Author-Date), AAA, APSA, ASA, CSE (Name-Year), GSA.
  - **Author-Page & Alpha-Numeric (3)**: MLA 9th, MHRA, CSE (Citation-Name).
  - **Medical & Health Sciences (4)**: AMA 11th, Vancouver, NLM, ICMJE.
  - **STEM & Technical (8)**: IEEE, ACM, ACS, AIP, AMS, ASCE, ASME, CSE (Citation-Sequence).
  - **Humanities, History & Law (8)**: Chicago (Notes & Bibliography), Turabian (Notes & Bibliography), Bluebook, ALWD, OSCOLA, McGill, AGLC 4th, SBL 2nd.
  - **Venues (6 additional beyond ACM)**: NeurIPS, ACL / EMNLP, Springer LNCS, Elsevier, Nature, arXiv (with live page/word budgets).
  - Plus **Custom University/Journal Template `.docx`** XML rule extraction.
- **Real Client-Side Parsing**:
  - `.docx` text & OOXML metadata via `mammoth` and `JSZip`.
  - `.pdf` extraction via local `pdfjs-dist` worker (`/pdf.worker.min.mjs`) with **two-column X-gutter reading-order detection**.
  - `.tex` LaTeX sections, abstract, `\cite`, and `\bibitem` parsing.
  - `.bib` (BibTeX) and `.ris` (Zotero/Mendeley/EndNote) import with deduplication.
- **3-Layer Deterministic Audit**:
  - **Layer 1 (Formatting)**: margins, fonts, spacing, running heads, page numbers, heading hierarchy (H1 to H5), hanging indents, table/figure captions, **table/figure/equation cross-references**, and **style-aware statistical notation** (including real Word `<w:i/>` italic runs).
  - **Layer 2 (Citations & References)**: 1-to-1 in-text vs. bibliography check, automatic **alphabetical vs. appearance re-sorting & citation re-numbering**, and **live Crossref + DataCite (arXiv) verification** with year-mismatch and retraction detection.
  - **Layer 3 (Structure & Register)**: required sections per paper type, abstract & venue length budgets, **acronym first-use & duplicate definition checks**, informal register flags, and **opt-in cloud deep prose check** (off by default).
- **Split-Screen Workspace** (`/workspace`):
  - **Jade pebble morning** light & dark themes, plus a **Paper: Light** warm manuscript sheet toggle inside dark mode.
  - Inline click-to-edit title, abstract (with live word count), `[TODO:]` placeholders, and body paragraphs.
  - Draggable **resizable split panes**, **keyboard shortcuts** (`J`/`K` step, `A` accept, `R` reject, `Escape` close modal), **local multi-draft history** (IndexedDB), and **Rule Inspector** modal with live overrides and clickable recently-updated edition chips.
- **7 Free Exports**:
  - Clean `.docx` (native Word styles, columns, margins, hanging indents, real `<w:i/>` stats)
  - Tracked Changes `.docx` (native OOXML `<w:del>` / `<w:ins>` + compliance log)
  - Audit Report `.pdf` (`jsPDF`)
  - Audit Report `.md`
  - LaTeX `.tex`
  - Deduplicated BibTeX `.bib`
  - RIS `.ris` (Zotero, Mendeley, EndNote)
- **Privacy First** (`/privacy`): no accounts, no analytics cookies, and zero model training retention.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 16 unit tests via tsx + node:test
npm run typecheck
npm run build
npm start
```

## Optional Environment Variables

Copy `.env.example` to `.env.local`:

```env
# Optional: public canonical URL for sitemap.xml and robots.txt
NEXT_PUBLIC_SITE_URL=https://paperpill.app

# Optional: polite-pool email for higher Crossref rate limits
CROSSREF_CONTACT_EMAIL=you@university.edu

# Optional: only used when a user explicitly enables "Run deep prose check"
LLM_PROVIDER=gemini
GEMINI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```

## Publishing / Deployment

- **Vercel**: Push this folder to GitHub and import it in Vercel. Next.js 16 builds and deploys with zero extra configuration (optional env vars above can be added in Project Settings).
- **Self-hosted Node**: Run `npm ci && npm run build && npm start` behind your reverse proxy on port `3000`.
- **Rebrand**: Change `APP_NAME` in `src/lib/config.ts`.
