import { NextRequest, NextResponse } from "next/server";
import { issueRecoveryHandoffPass } from "@/agents/coordinatorAgent";
import {
  evaluateVerificationAnswers,
  generateVerificationQuestions,
} from "@/agents/verifierAgent";
import {
  finalizeVerification,
  getPublicDashboardPayload,
  getRawStore,
  markRecovered,
  saveVerificationSession,
} from "@/lib/store";
import { AgentTraceEvent, VerificationSession } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action ?? "start");
    const matchId = String(body.matchId ?? "");

    if (!matchId) {
      return NextResponse.json(
        { error: "matchId is required" },
        { status: 400 }
      );
    }

    const store = getRawStore();
    const match = store.matches.find((m) => m.id === matchId);
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    const lostItem = store.items.find((i) => i.id === match.lostItemId);
    const foundItem = store.items.find((i) => i.id === match.foundItemId);
    if (!lostItem || !foundItem) {
      return NextResponse.json(
        { error: "Linked lost or found item missing" },
        { status: 404 }
      );
    }

    if (action === "start") {
      // Return existing session if already approved or pending
      const existing = store.verifications[matchId];
      if (existing && existing.status === "approved") {
        return NextResponse.json({
          session: existing,
          handoffPass: lostItem.handoffPass ?? foundItem.handoffPass,
          dashboard: getPublicDashboardPayload(),
        });
      }

      const generated = await generateVerificationQuestions(lostItem, foundItem);
      const session: VerificationSession = {
        id: `ver-${Date.now()}`,
        matchId,
        questions: generated.questions,
        answers: [],
        status: "pending",
        score: 0,
        feedback: "",
        createdAt: new Date().toISOString(),
      };

      const trace: AgentTraceEvent = {
        id: `trace-ver-start-${Date.now()}`,
        runId: `run-ver-${Date.now()}`,
        agent: "VerifierAgent",
        stepOrder: 3,
        status: "completed",
        summary: generated.agentSummary,
        detail: generated.agentDetail,
        durationMs: generated.durationMs,
        timestamp: new Date().toISOString(),
        relatedMatchId: matchId,
      };

      saveVerificationSession(matchId, session, [trace]);

      return NextResponse.json({
        session,
        trace,
        dashboard: getPublicDashboardPayload(),
      });
    }

    if (action === "submit") {
      let existing = store.verifications[matchId];
      if (!existing) {
        const fallbackQuestions = Array.isArray(body.questions)
          ? body.questions
          : (await generateVerificationQuestions(lostItem, foundItem)).questions;
        existing = {
          id: `ver-${Date.now()}`,
          matchId,
          questions: fallbackQuestions,
          answers: [],
          status: "pending",
          score: 0,
          feedback: "",
          createdAt: new Date().toISOString(),
        };
      }

      const answers = Array.isArray(body.answers) ? body.answers : [];
      const evaluation = await evaluateVerificationAnswers(
        foundItem,
        match,
        existing.questions,
        answers
      );

      const updatedSession: VerificationSession = {
        ...existing,
        answers,
        status: evaluation.approved ? "approved" : "flagged",
        score: evaluation.score,
        feedback: evaluation.feedback,
        evaluatedAt: new Date().toISOString(),
      };

      const traces: AgentTraceEvent[] = [
        {
          id: `trace-ver-eval-${Date.now()}`,
          runId: `run-ver-eval-${Date.now()}`,
          agent: "VerifierAgent",
          stepOrder: 3,
          status: evaluation.approved ? "completed" : "flagged",
          summary: evaluation.agentSummary,
          detail: evaluation.agentDetail,
          durationMs: evaluation.durationMs,
          timestamp: new Date().toISOString(),
          relatedMatchId: matchId,
        },
      ];

      let handoffPass = undefined;
      let notification = undefined;

      if (evaluation.approved) {
        const coord = issueRecoveryHandoffPass(lostItem, foundItem, match);
        handoffPass = coord.handoffPass;
        traces.push({
          id: `trace-coord-pass-${Date.now()}`,
          runId: `run-ver-eval-${Date.now()}`,
          agent: "CoordinatorAgent",
          stepOrder: 4,
          status: "completed",
          summary: coord.agentSummary,
          detail: coord.agentDetail,
          durationMs: coord.durationMs,
          timestamp: new Date().toISOString(),
          relatedMatchId: matchId,
        });
        notification = {
          id: `notif-pass-${Date.now()}`,
          title: `Recovery Handoff Pass Ready: ${handoffPass.passId}`,
          message: `Ownership verified! Pickup PIN ${handoffPass.pin} at ${handoffPass.pickupLocation}.`,
          matchId,
          confidence: match.compositeScore,
          createdAt: new Date().toISOString(),
          read: false,
        };
      }

      finalizeVerification({
        matchId,
        session: updatedSession,
        handoffPass,
        traces,
        notification,
      });

      return NextResponse.json({
        session: updatedSession,
        handoffPass,
        traces,
        dashboard: getPublicDashboardPayload(),
      });
    }

    if (action === "recover") {
      const res = markRecovered(matchId);
      if (!res.success) {
        return NextResponse.json(
          { error: "Unable to mark match as recovered" },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        trace: res.trace,
        dashboard: getPublicDashboardPayload(),
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/verify error:", err);
    return NextResponse.json(
      { error: "Verification pipeline error" },
      { status: 500 }
    );
  }
}
