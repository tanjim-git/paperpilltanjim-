/**
 * Real client-side PDF text extraction powered by pdfjs-dist.
 * Includes X-gutter two-column reading-order detection for IEEE, ACM,
 * ACL, and Nature PDFs, keeping full-width headers above split columns.
 */

export interface PdfTextItem {
  x: number;
  y: number;
  width: number;
  str: string;
}

function groupByY(items: PdfTextItem[]): string[] {
  const buckets = new Map<number, PdfTextItem[]>();
  for (const item of items) {
    const yKey = Math.round(item.y / 3) * 3;
    const row = buckets.get(yKey) ?? [];
    row.push(item);
    buckets.set(yKey, row);
  }
  return Array.from(buckets.keys())
    .sort((a, b) => b - a)
    .map((y) =>
      (buckets.get(y) ?? [])
        .sort((a, b) => a.x - b.x)
        .map((it) => it.str.trim())
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
}

/**
 * Pure helper (unit-testable) that detects a vertical center gutter to read
 * full-width title/abstract lines first, then the entire left column, then the
 * entire right column. Falls back cleanly to single-column top-to-bottom order.
 */
export function reconstructPageLines(
  rawItems: PdfTextItem[],
  pageWidth: number
): { lines: string[]; isTwoColumn: boolean } {
  const items = rawItems.filter((it) => it.str && it.str.trim().length > 0);
  if (items.length < 6 || pageWidth <= 0) {
    return { lines: groupByY(items), isTwoColumn: false };
  }

  const gutterCenter = pageWidth * 0.5;
  const bandHalf = pageWidth * 0.03; // 6% center gutter window
  const leftItems = items.filter((it) => it.x + it.width * 0.5 < gutterCenter - bandHalf);
  const rightItems = items.filter((it) => it.x > gutterCenter + bandHalf);
  const spanningItems = items.filter(
    (it) => it.x < gutterCenter - bandHalf && it.x + it.width > gutterCenter + bandHalf
  );

  // Two-column heuristic: meaningful content on both sides and very few crossing spans
  const isTwoColumn =
    leftItems.length >= 6 &&
    rightItems.length >= 6 &&
    spanningItems.length <= Math.max(3, Math.floor(items.length * 0.12));

  if (!isTwoColumn) {
    return { lines: groupByY(items), isTwoColumn: false };
  }

  // Keep full-width header/title/abstract items positioned above the right column start
  const rightTopY = Math.max(...rightItems.map((it) => it.y));
  const headerCutoffY = rightTopY + 12;

  // Separate spanning lines or lines sitting strictly above both columns
  const headerItems = items.filter(
    (it) =>
      it.y > headerCutoffY ||
      (it.x < gutterCenter - bandHalf && it.x + it.width > gutterCenter + bandHalf)
  );
  const bodyItems = items.filter((it) => !headerItems.includes(it));

  const bodyLeft = bodyItems.filter((it) => it.x + it.width * 0.5 < gutterCenter);
  const bodyRight = bodyItems.filter((it) => it.x + it.width * 0.5 >= gutterCenter);

  return {
    lines: [...groupByY(headerItems), ...groupByY(bodyLeft), ...groupByY(bodyRight)],
    isTwoColumn: true,
  };
}

export async function extractTextFromPdfFile(
  buffer: ArrayBuffer,
  options: { maxPages?: number } = {}
): Promise<{
  text: string;
  pageCount: number;
  extractedPages: number;
  twoColumnPages: number;
}> {
  // Use the legacy build so Uint8Array.prototype.toHex and similar newer ES APIs
  // are polyfilled across Electron, older Chromium/WebView, and Node.
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  // Clone the buffer before handing it to pdf.js because the worker transfers
  // (detaches) the underlying ArrayBuffer, which would break any caller fallback.
  const dataCopy = new Uint8Array(buffer.slice(0));

  const loadingTask = pdfjsLib.getDocument({
    data: dataCopy,
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const limit = Math.min(pageCount, options.maxPages ?? 40);
  const pageTexts: string[] = [];
  let twoColumnPages = 0;

  for (let p = 1; p <= limit; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const content = await page.getTextContent();

    const items: PdfTextItem[] = [];
    for (const rawItem of content.items) {
      if (!("str" in rawItem) || typeof rawItem.str !== "string") continue;
      if (!rawItem.str.trim()) continue;
      const transform = rawItem.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;
      const width = typeof rawItem.width === "number" ? rawItem.width : 0;
      items.push({ x, y, width, str: rawItem.str });
    }

    const { lines, isTwoColumn } = reconstructPageLines(items, viewport.width);
    if (isTwoColumn) twoColumnPages++;
    if (lines.length > 0) {
      pageTexts.push(lines.join("\n"));
    }
  }

  await loadingTask.destroy();
  return {
    text: pageTexts.join("\n\n").trim(),
    pageCount,
    extractedPages: limit,
    twoColumnPages,
  };
}
