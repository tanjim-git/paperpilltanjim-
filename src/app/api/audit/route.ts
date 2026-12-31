import { NextRequest, NextResponse } from "next/server";
import { API_CONFIG, FEATURE_FLAGS } from "@/lib/config";
import {
  applyAuditFixes,
  computeComplianceScores,
  runDeterministicAudit,
} from "@/lib/audit-engine";
import { resolveStyleSpec } from "@/lib/styles";
import { AuditError, DocumentAST, PaperType, RuleSource, StyleId } from "@/lib/types";

interface AuditRequestBody {
  ast: DocumentAST;
  styleId: StyleId;
  paperType: PaperType;
  ruleSource?: RuleSource;
  /** Explicit user opt-in for optional cloud Layer 3 prose check */
  deepProseCheck?: boolean;
}

/**
 * POST /api/audit
 *
 * Default behavior is 100% local/deterministic (never calls an external LLM).
 * Only calls a cloud LLM provider when ALL of the following are true:
 *   1. User explicitly sets `deepProseCheck: true`
 *   2. A server-side key is configured in `.env.local`
 *      (`GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY`)
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AuditRequestBody;
    if (!body?.ast || !body.styleId || !body.paperType) {
      return NextResponse.json(
        { error: "Missing required fields: ast, styleId, paperType." },
        { status: 400 }
      );
    }

    const ruleSource: RuleSource = body.ruleSource ?? {
      type: "preset",
      styleId: body.styleId,
    };

    const styleSpec = resolveStyleSpec(
      body.styleId,
      ruleSource.customOverrides,
      ruleSource.templateName
    );

    const baselineAudit = runDeterministicAudit(
      body.ast,
      styleSpec,
      body.paperType,
      ruleSource
    );

    // Default: stay strictly local/rule-based when user has not opted in
    if (!body.deepProseCheck) {
      return NextResponse.json({
        ...baselineAudit,
        engine: "local-rules",
        deep_check_status: "disabled",
        deep_check_message: "Local rule-based audit only. No data sent to cloud models.",
      });
    }

    const provider = API_CONFIG.LLM_PROVIDER;
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
    const hasConfiguredKey = Boolean(
      (provider === "gemini" && geminiKey) ||
        (provider === "openai" && openAiKey) ||
        (provider === "anthropic" && anthropicKey) ||
        geminiKey ||
        openAiKey ||
        anthropicKey
    );

    if (!hasConfiguredKey) {
      return NextResponse.json({
        ...baselineAudit,
        engine: "local-rules",
        deep_check_status: "no_key",
        deep_check_message:
          "Deep prose check requires GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in .env.local. Returning local rule-based results only.",
      });
    }

    // Attempt opt-in cloud Layer 3 check when key is configured
    try {
      const llmPrompt = [
        `You are an academic copy editor reviewing a research manuscript AST for ${styleSpec.name} (${body.paperType}).`,
        `NEVER alter citations, DOIs, numeric values, or terms in lockedTerms: ${JSON.stringify(body.ast.lockedTerms)}.`,
        `Return strict JSON only: { "errors": [{ "section": string, "rule_title": string, "original_snippet": string, "fixed_snippet": string, "reason": string }] }`,
        `Focus strictly on clarity, hedging, passive/active balance, and logical flow.`,
        `AST excerpt: ${JSON.stringify({
          abstract: body.ast.abstract,
          sections: body.ast.sections.map((s) => ({
            heading: s.heading,
            text: s.blocks
              .filter((b) => b.type === "paragraph")
              .map((b) => b.text)
              .join("\n"),
          })),
        })}`,
      ].join("\n\n");

      let extraErrors: AuditError[] = [];

      if ((provider === "gemini" || !openAiKey) && geminiKey) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: llmPrompt }] }],
              generationConfig: { responseMimeType: "application/json" },
            }),
          }
        );
        if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        const parsed = JSON.parse(text) as { errors?: Array<Partial<AuditError>> };
        extraErrors = (parsed.errors ?? []).slice(0, 6).map((item, idx) => ({
          id: `L3-DEEP-${idx + 1}`,
          layer: 3,
          severity: "suggestion",
          section: item.section ?? "Body",
          rule: "DEEP-L3-PROSE",
          rule_title: item.rule_title ?? "Deep Prose Suggestion",
          original_snippet: item.original_snippet ?? "",
          fixed_snippet: item.fixed_snippet ?? "",
          reason: item.reason ?? "Optional cloud Layer 3 prose review suggestion.",
          citation_safe_locked: true,
          status: "pending",
        }));
      } else if (openAiKey) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: llmPrompt }],
          }),
        });
        if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content ?? "{}";
        const parsed = JSON.parse(text) as { errors?: Array<Partial<AuditError>> };
        extraErrors = (parsed.errors ?? []).slice(0, 6).map((item, idx) => ({
          id: `L3-DEEP-${idx + 1}`,
          layer: 3,
          severity: "suggestion",
          section: item.section ?? "Body",
          rule: "DEEP-L3-PROSE",
          rule_title: item.rule_title ?? "Deep Prose Suggestion",
          original_snippet: item.original_snippet ?? "",
          fixed_snippet: item.fixed_snippet ?? "",
          reason: item.reason ?? "Optional cloud Layer 3 prose review suggestion.",
          citation_safe_locked: true,
          status: "pending",
        }));
      }

      const merged = [...baselineAudit.errors, ...extraErrors];
      const scores = computeComplianceScores(merged);
      void FEATURE_FLAGS.ENABLE_LIVE_LLM_AUDIT;

      return NextResponse.json({
        ...baselineAudit,
        errors: merged,
        score: scores.score,
        baseline_score: scores.score,
        layer_scores: {
          layer1: scores.layer1,
          layer2: scores.layer2,
          layer3: scores.layer3,
        },
        updated_ast: applyAuditFixes(body.ast, merged, styleSpec, false),
        engine: "llm-live",
        deep_check_status: "completed",
        deep_check_message: `Deep prose check added ${extraErrors.length} Layer 3 suggestions.`,
      });
    } catch (cloudErr) {
      return NextResponse.json({
        ...baselineAudit,
        engine: "local-rules",
        deep_check_status: "error",
        deep_check_message: `Cloud prose check unavailable (${
          cloudErr instanceof Error ? cloudErr.message : "network error"
        }). Kept local rule-based results.`,
      });
    }
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to run audit.",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
