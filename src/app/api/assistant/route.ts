import { NextRequest, NextResponse } from "next/server";
import {
  AssistantChatTurn,
  runDetectiveAssistant,
} from "@/agents/assistantAgent";
import { getPublicDashboardPayload } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body.message ?? "").trim();
    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const history: AssistantChatTurn[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (h: unknown): h is AssistantChatTurn =>
              typeof h === "object" &&
              h !== null &&
              ((h as AssistantChatTurn).role === "user" ||
                (h as AssistantChatTurn).role === "assistant") &&
              typeof (h as AssistantChatTurn).content === "string"
          )
          .slice(-8)
      : [];

    const payload = getPublicDashboardPayload();
    const result = await runDetectiveAssistant({
      message,
      history,
      items: payload.items,
      matches: payload.matches,
      metrics: payload.metrics,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/assistant error:", err);
    return NextResponse.json(
      { error: "Detective AI Assistant failed to respond." },
      { status: 500 }
    );
  }
}
