import { CAMPUS_ZONES } from "@/lib/campusGraph";
import {
  HandoffPass,
  LostFoundItem,
  MatchRecord,
  NotificationItem,
} from "@/lib/types";

export function coordinateMatchNotification(
  match: MatchRecord,
  lostItem: LostFoundItem,
  foundItem: LostFoundItem
): {
  notification?: NotificationItem;
  agentSummary: string;
  agentDetail: string;
  durationMs: number;
} {
  if (match.compositeScore >= 75) {
    const notification: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${match.compositeScore}% Match Alert: ${lostItem.title}`,
      message: `CoordinatorAgent linked #${lostItem.caseCode} with #${foundItem.caseCode} (${CAMPUS_ZONES[foundItem.zoneId].name}). Ready for ownership verification.`,
      matchId: match.id,
      confidence: match.compositeScore,
      createdAt: new Date().toISOString(),
      read: false,
    };

    return {
      notification,
      agentSummary: `CoordinatorAgent triggered real-time alert (${match.compositeScore}% ≥ 75% threshold)`,
      agentDetail: `Escalated status to Matched; pickup desk staged at ${CAMPUS_ZONES[foundItem.zoneId].pickupDesk}.`,
      durationMs: 85,
    };
  }

  return {
    agentSummary: `CoordinatorAgent logged candidate match (${match.compositeScore}% < 75% auto-alert threshold)`,
    agentDetail: `Stored as Suggested match for manual inspection without triggering urgent push alert.`,
    durationMs: 65,
  };
}

export function issueRecoveryHandoffPass(
  lostItem: LostFoundItem,
  foundItem: LostFoundItem,
  match: MatchRecord
): {
  handoffPass: HandoffPass;
  agentSummary: string;
  agentDetail: string;
  durationMs: number;
} {
  const zone = CAMPUS_ZONES[foundItem.zoneId];
  const pin = String(Math.floor(100000 + Math.random() * 900000));
  const passId = `PASS-${lostItem.caseCode}-${pin.slice(0, 3)}`;
  const issuedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

  const qrPayload = JSON.stringify({
    passId,
    matchId: match.id,
    lostCase: lostItem.caseCode,
    foundCase: foundItem.caseCode,
    pin,
    desk: zone.pickupDesk,
  });

  const handoffPass: HandoffPass = {
    passId,
    pin,
    qrPayload,
    pickupLocation: zone.pickupDesk,
    deskHours: zone.deskHours,
    issuedAt,
    expiresAt,
    status: "Active",
  };

  return {
    handoffPass,
    agentSummary: `CoordinatorAgent issued Handoff Pass ${passId} (PIN: ${pin})`,
    agentDetail: `Designated safe pickup at ${zone.pickupDesk} (${zone.deskHours}). Status transitioned to Verified.`,
    durationMs: 95,
  };
}
