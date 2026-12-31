import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "manuscript";
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

/**
 * Split text containing inline statistical/markdown italic markers like `*p*`, `*t*`,
 * `*F*`, `*d*`, `*r*`, `*M*`, `*SD*`, `*n*` into typed runs for preview, DOCX, and LaTeX.
 */
export function parseInlineItalicSegments(
  text: string
): Array<{ text: string; italic: boolean }> {
  const segments: Array<{ text: string; italic: boolean }> = [];
  const re = /\*([A-Za-z]{1,4})\*/g;
  let lastIdx = 0;

  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    if (start > lastIdx) {
      segments.push({ text: text.slice(lastIdx, start), italic: false });
    }
    segments.push({ text: m[1], italic: true });
    lastIdx = start + m[0].length;
  }

  if (lastIdx < text.length) {
    segments.push({ text: text.slice(lastIdx), italic: false });
  }
  return segments.length > 0 ? segments : [{ text, italic: false }];
}
