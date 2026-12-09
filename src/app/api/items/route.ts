import { NextRequest, NextResponse } from "next/server";
import { runFourAgentIntakePipeline } from "@/agents/orchestrator";
import {
  getPublicDashboardPayload,
  getRawStore,
  markAllNotificationsRead,
  sanitizeItemForPublic,
  savePipelineResult,
} from "@/lib/store";
import { CampusZoneId, ItemType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = getPublicDashboardPayload();
  return NextResponse.json(payload);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const type: ItemType = body.type === "found" ? "found" : "lost";
    const zoneId: CampusZoneId = body.zoneId || "main-library";

    const store = getRawStore();
    const result = await runFourAgentIntakePipeline(
      {
        type,
        title: String(body.title ?? ""),
        description: String(body.description ?? ""),
        zoneId,
        subLocation: String(body.subLocation ?? ""),
        timestamp: String(body.timestamp ?? new Date().toISOString()),
        imageDataUrl: body.imageDataUrl ? String(body.imageDataUrl) : undefined,
        fileName: body.fileName ? String(body.fileName) : undefined,
        privateProofDetail: body.privateProofDetail
          ? String(body.privateProofDetail)
          : undefined,
        reporterAlias: body.reporterAlias
          ? String(body.reporterAlias)
          : undefined,
      },
      store.items
    );

    savePipelineResult(result);

    return NextResponse.json({
      item: sanitizeItemForPublic(result.newItem),
      matches: result.newMatches,
      traces: result.traces,
      notification: result.notification,
      dashboard: getPublicDashboardPayload(),
    });
  } catch (err) {
    console.error("POST /api/items error:", err);
    return NextResponse.json(
      { error: "Failed to process submission through detective pipeline." },
      { status: 500 }
    );
  }
}

export async function PATCH() {
  markAllNotificationsRead();
  return NextResponse.json({ ok: true });
}
