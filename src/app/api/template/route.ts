import { NextRequest, NextResponse } from "next/server";
import { extractRulesFromDocxTemplate } from "@/lib/template-extractor";

/**
 * POST /api/template
 *
 * Accepts multipart form upload of a University/Journal Template `.docx`,
 * parses its OOXML margins, page size, columns, font, size, and line spacing.
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No .docx template file provided." }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const extracted = await extractRulesFromDocxTemplate(buffer, file.name);
    return NextResponse.json({
      templateName: file.name.replace(/\.docx$/i, ""),
      extractedAt: new Date().toISOString(),
      ...extracted,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Could not parse .docx template.", detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
