import { NextRequest, NextResponse } from "next/server";
import { getPublicDashboardPayload, getRawStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const matchId = req.nextUrl.searchParams.get("matchId");
  const payload = getPublicDashboardPayload();

  if (!matchId) {
    return NextResponse.json(payload);
  }

  const match = payload.matches.find((m) => m.id === matchId);
  if (!match) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const store = getRawStore();
  const lostItem = payload.items.find((i) => i.id === match.lostItemId);
  const foundItem = payload.items.find((i) => i.id === match.foundItemId);
  const traces = store.traces.filter((t) => t.relatedMatchId === matchId);

  return NextResponse.json({
    match,
    lostItem,
    foundItem,
    traces,
  });
}
