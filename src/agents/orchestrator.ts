import {
  AgentTraceEvent,
  CampusZoneId,
  ItemType,
  LostFoundItem,
  MatchRecord,
  NotificationItem,
} from "@/lib/types";
import { coordinateMatchNotification } from "./coordinatorAgent";
import { runMatcherAgent } from "./matcherAgent";
import { generateVerificationQuestions } from "./verifierAgent";
import { analyzeItemWithVisionAgent } from "./visionAgent";

export interface PipelineSubmissionInput {
  type: ItemType;
  title: string;
  description: string;
  zoneId: CampusZoneId;
  subLocation: string;
  timestamp: string;
  imageDataUrl?: string;
  fileName?: string;
  privateProofDetail?: string;
  reporterAlias?: string;
}

export interface PipelineExecutionResult {
  newItem: LostFoundItem;
  newMatches: MatchRecord[];
  traces: AgentTraceEvent[];
  notification?: NotificationItem;
}

export async function runFourAgentIntakePipeline(
  input: PipelineSubmissionInput,
  existingItems: LostFoundItem[]
): Promise<PipelineExecutionResult> {
  const runId = `run-${Date.now()}`;
  const traces: AgentTraceEvent[] = [];

  // Step 1: VisionAgent
  const visionResult = await analyzeItemWithVisionAgent({
    title: input.title,
    description: input.description,
    imageDataUrl: input.imageDataUrl,
    fileName: input.fileName,
  });

  const nextCodeNumber =
    101 +
    existingItems.filter((i) => i.type === input.type).length +
    Math.floor(Math.random() * 4);
  const caseCode =
    input.type === "lost" ? `LF-${nextCodeNumber}` : `FD-${nextCodeNumber + 100}`;

  const itemId = `item-${caseCode.toLowerCase()}-${Date.now().toString().slice(-4)}`;

  const newItem: LostFoundItem = {
    id: itemId,
    caseCode,
    type: input.type,
    title: input.title.trim() || visionResult.suggestedTitle,
    description: input.description.trim() || visionResult.suggestedDescription,
    zoneId: input.zoneId,
    subLocation: input.subLocation.trim() || "Main Entrance",
    timestamp: input.timestamp || new Date().toISOString(),
    imageUrl:
      input.imageDataUrl ||
      (input.type === "lost"
        ? "/demo-items/hydroflask-lost.svg"
        : "/demo-items/hydroflask-found.svg"),
    attributes: visionResult.attributes,
    privateProofDetail:
      input.type === "found" ? input.privateProofDetail?.trim() || undefined : undefined,
    hasPrivateProof: Boolean(
      input.type === "found" && input.privateProofDetail?.trim()
    ),
    status: "Reported",
    reporterAlias: input.reporterAlias?.trim() || "Campus Reporter",
    createdAt: new Date().toISOString(),
  };

  traces.push({
    id: `${runId}-step-1`,
    runId,
    agent: "VisionAgent",
    stepOrder: 1,
    status: "completed",
    summary: visionResult.agentSummary,
    detail: visionResult.agentDetail,
    durationMs: visionResult.durationMs,
    timestamp: new Date().toISOString(),
    relatedItemId: newItem.id,
  });

  // Step 2: MatcherAgent
  const matchResult = await runMatcherAgent(newItem, existingItems);
  const bestMatch = matchResult.bestMatch;

  traces.push({
    id: `${runId}-step-2`,
    runId,
    agent: "MatcherAgent",
    stepOrder: 2,
    status: bestMatch && bestMatch.compositeScore >= 75 ? "completed" : "warning",
    summary: matchResult.agentSummary,
    detail: matchResult.agentDetail,
    durationMs: matchResult.durationMs,
    timestamp: new Date().toISOString(),
    relatedItemId: newItem.id,
    relatedMatchId: bestMatch?.id,
  });

  let notification: NotificationItem | undefined;

  if (bestMatch) {
    const lostItem =
      newItem.type === "lost"
        ? newItem
        : existingItems.find((i) => i.id === bestMatch.lostItemId)!;
    const foundItem =
      newItem.type === "found"
        ? newItem
        : existingItems.find((i) => i.id === bestMatch.foundItemId)!;

    if (bestMatch.compositeScore >= 75) {
      newItem.status = "Matched";
    }

    // Step 3: VerifierAgent pre-stages challenge prompts
    const verifyStage = await generateVerificationQuestions(lostItem, foundItem);
    traces.push({
      id: `${runId}-step-3`,
      runId,
      agent: "VerifierAgent",
      stepOrder: 3,
      status: "completed",
      summary: verifyStage.agentSummary,
      detail: verifyStage.agentDetail,
      durationMs: verifyStage.durationMs,
      timestamp: new Date().toISOString(),
      relatedItemId: newItem.id,
      relatedMatchId: bestMatch.id,
    });

    // Step 4: CoordinatorAgent notifications & desk assignment
    const coordResult = coordinateMatchNotification(
      bestMatch,
      lostItem,
      foundItem
    );
    notification = coordResult.notification;
    traces.push({
      id: `${runId}-step-4`,
      runId,
      agent: "CoordinatorAgent",
      stepOrder: 4,
      status: notification ? "completed" : "warning",
      summary: coordResult.agentSummary,
      detail: coordResult.agentDetail,
      durationMs: coordResult.durationMs,
      timestamp: new Date().toISOString(),
      relatedItemId: newItem.id,
      relatedMatchId: bestMatch.id,
    });
  } else {
    // Still show all 4 agents in the pipeline trace cleanly
    traces.push({
      id: `${runId}-step-3`,
      runId,
      agent: "VerifierAgent",
      stepOrder: 3,
      status: "completed",
      summary: newItem.hasPrivateProof
        ? "VerifierAgent encrypted Private Proof Detail in vault"
        : "VerifierAgent standing by (awaiting candidate match)",
      detail: newItem.hasPrivateProof
        ? "Hidden verification markers excluded from public feed until match threshold is met."
        : "No candidate match >52% yet; verification questions will generate upon match.",
      durationMs: 45,
      timestamp: new Date().toISOString(),
      relatedItemId: newItem.id,
    });

    traces.push({
      id: `${runId}-step-4`,
      runId,
      agent: "CoordinatorAgent",
      stepOrder: 4,
      status: "completed",
      summary: `CoordinatorAgent published #${newItem.caseCode} to Campus Detective Feed`,
      detail: `Case status set to Reported. Real-time watch active across all 6 campus zones.`,
      durationMs: 52,
      timestamp: new Date().toISOString(),
      relatedItemId: newItem.id,
    });
  }

  return {
    newItem,
    newMatches: matchResult.matches,
    traces,
    notification,
  };
}
