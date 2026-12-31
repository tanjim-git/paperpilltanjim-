import JSZip from "jszip";
import { StyleRuleSpec } from "./types";

/**
 * Extract real OOXML formatting rules (page size, margins, default font, size,
 * line spacing) from an uploaded University or Journal Template `.docx`.
 */
export async function extractRulesFromDocxTemplate(
  buffer: ArrayBuffer,
  filename: string
): Promise<{
  rules: Partial<StyleRuleSpec>;
  summary: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const docXml = await zip.file("word/document.xml")?.async("string");
  const stylesXml = await zip.file("word/styles.xml")?.async("string");

  const summary: string[] = [];
  const rules: Partial<StyleRuleSpec> = {
    name: filename.replace(/\.docx$/i, ""),
    shortName: filename.replace(/\.docx$/i, "").slice(0, 22),
  };

  // Parse w:pgMar (twips: 1440 twips = 1 inch)
  if (docXml) {
    const pgMar = docXml.match(/<w:pgMar[^>]+>/);
    if (pgMar) {
      const readTwips = (attr: string) => {
        const m = pgMar[0].match(new RegExp(`w:${attr}="(\\d+)"`));
        return m ? Number((Number(m[1]) / 1440).toFixed(2)) : 1;
      };
      rules.marginInches = {
        top: readTwips("top"),
        right: readTwips("right"),
        bottom: readTwips("bottom"),
        left: readTwips("left"),
      };
      summary.push(
        `Margins extracted: ${rules.marginInches.top}"T / ${rules.marginInches.right}"R / ${rules.marginInches.bottom}"B / ${rules.marginInches.left}"L`
      );
    }

    const pgSz = docXml.match(/<w:pgSz[^>]+>/);
    if (pgSz) {
      const wMatch = pgSz[0].match(/w:w="(\d+)"/);
      if (wMatch) {
        const widthInches = Number(wMatch[1]) / 1440;
        rules.pageSize = Math.abs(widthInches - 8.27) < 0.15 ? "A4" : "Letter";
        summary.push(`Page size detected: ${rules.pageSize} (${widthInches.toFixed(2)}" wide)`);
      }
    }

    const cols = docXml.match(/<w:cols[^>]*w:num="(\d+)"/);
    if (cols) {
      rules.columns = Number(cols[1]) >= 2 ? 2 : 1;
      summary.push(`Column layout: ${rules.columns}-column`);
    }
  }

  // Parse docDefaults font, font size (half-points), and line spacing
  if (stylesXml) {
    const fontMatch =
      stylesXml.match(/<w:rFonts[^>]*w:ascii="([^"]+)"/) ??
      stylesXml.match(/<w:rFonts[^>]*w:hAnsi="([^"]+)"/);
    if (fontMatch) {
      rules.fontFamily = fontMatch[1];
      summary.push(`Primary font family: ${fontMatch[1]}`);
    }

    const szMatch = stylesXml.match(/<w:sz\s+w:val="(\d+)"/);
    if (szMatch) {
      rules.fontSizePt = Number((Number(szMatch[1]) / 2).toFixed(1));
      summary.push(`Base font size: ${rules.fontSizePt} pt`);
    }

    const lineMatch = stylesXml.match(/<w:spacing[^>]*w:line="(\d+)"/);
    if (lineMatch) {
      const ratio = Number((Number(lineMatch[1]) / 240).toFixed(2));
      if (ratio >= 0.9 && ratio <= 3.0) {
        rules.lineSpacing = ratio;
        summary.push(`Line spacing: ${ratio}×`);
      }
    }
  }

  if (summary.length === 0) {
    summary.push("Default academic margins (1\") and Times New Roman 12pt inferred.");
    rules.fontFamily = "Times New Roman";
    rules.fontSizePt = 12;
    rules.lineSpacing = 2.0;
    rules.marginInches = { top: 1, right: 1, bottom: 1, left: 1 };
  }

  return { rules, summary };
}
