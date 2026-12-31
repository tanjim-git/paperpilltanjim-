import { NextRequest, NextResponse } from "next/server";
import { resolveStyleSpec } from "@/lib/styles";
import { getAllRuleUpdates, getRuleUpdateForStyle } from "@/lib/rule-updates";
import { StyleId } from "@/lib/types";

interface RuleCheckRequest {
  styleId?: StyleId;
  checkAll?: boolean;
  /** Optional quick check of the official style guide homepage reachability */
  verifySource?: boolean;
}

/**
 * POST /api/rules/check
 *
 * Returns instant rule-version status, edition changelog highlights, and
 * verification timestamp for the active style guide (or all 38 presets).
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as RuleCheckRequest;
    const checkedAt = new Date().toISOString();

    if (body.styleId && !body.checkAll) {
      const spec = resolveStyleSpec(body.styleId);
      const entry = getRuleUpdateForStyle(spec);
      let sourceReachable: boolean | null = null;

      if (body.verifySource && entry.sourceUrl) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3000);
          const res = await fetch(entry.sourceUrl, {
            method: "HEAD",
            signal: controller.signal,
            headers: { "User-Agent": "PaperPill-RuleChecker/1.0" },
          });
          clearTimeout(timer);
          sourceReachable = res.ok || res.status === 403 || res.status === 405;
        } catch {
          sourceReachable = false;
        }
      }

      return NextResponse.json({
        checked_at: checkedAt,
        source_reachable: sourceReachable,
        active: entry,
        updated_styles: getAllRuleUpdates().filter((u) => u.status === "updated"),
      });
    }

    const all = getAllRuleUpdates();
    return NextResponse.json({
      checked_at: checkedAt,
      total_styles: all.length,
      updated_count: all.filter((u) => u.status === "updated").length,
      updates: all,
      updated_styles: all.filter((u) => u.status === "updated"),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Could not check rule updates.",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
