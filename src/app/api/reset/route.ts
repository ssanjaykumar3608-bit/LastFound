import { NextResponse } from "next/server";
import { getPublicDashboardPayload, resetDemoStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  resetDemoStore();
  return NextResponse.json({
    ok: true,
    dashboard: getPublicDashboardPayload(),
  });
}
