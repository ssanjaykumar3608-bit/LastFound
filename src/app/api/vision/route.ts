import { NextRequest, NextResponse } from "next/server";
import { analyzeItemWithVisionAgent } from "@/agents/visionAgent";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await analyzeItemWithVisionAgent({
      title: body.title ? String(body.title) : undefined,
      description: body.description ? String(body.description) : undefined,
      imageDataUrl: body.imageDataUrl ? String(body.imageDataUrl) : undefined,
      fileName: body.fileName ? String(body.fileName) : undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/vision error:", err);
    return NextResponse.json(
      { error: "VisionAgent analysis failed." },
      { status: 500 }
    );
  }
}
