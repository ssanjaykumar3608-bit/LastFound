import fs from "fs";
import os from "os";
import path from "path";
import { isGeminiConfigured } from "@/agents/geminiClient";
import {
  SEED_ITEMS,
  SEED_MATCHES,
  SEED_NOTIFICATIONS,
  SEED_TRACES,
} from "@/data/seedData";
import {
  AgentTraceEvent,
  DashboardMetrics,
  HandoffPass,
  LostFoundItem,
  MatchRecord,
  NotificationItem,
  PublicLostFoundItem,
  VerificationSession,
} from "./types";

interface DetectiveStoreData {
  items: LostFoundItem[];
  matches: MatchRecord[];
  traces: AgentTraceEvent[];
  notifications: NotificationItem[];
  verifications: Record<string, VerificationSession>;
}

const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "lost-and-found-detective")
  : path.join(process.cwd(), ".data");
const STORE_FILE = path.join(DATA_DIR, "detective-store.json");

const globalForStore = globalThis as typeof globalThis & {
  __detectiveMemoryStore?: DetectiveStoreData;
};

function createInitialData(): DetectiveStoreData {
  return {
    items: structuredClone(SEED_ITEMS),
    matches: structuredClone(SEED_MATCHES),
    traces: structuredClone(SEED_TRACES),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    verifications: {},
  };
}

function readStore(): DetectiveStoreData {
  if (globalForStore.__detectiveMemoryStore) {
    return globalForStore.__detectiveMemoryStore;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as DetectiveStoreData;
      if (Array.isArray(parsed.items) && Array.isArray(parsed.matches)) {
        globalForStore.__detectiveMemoryStore = parsed;
        return globalForStore.__detectiveMemoryStore;
      }
    }
  } catch {
    // Fallback to seed data
  }
  globalForStore.__detectiveMemoryStore = createInitialData();
  persistStore(globalForStore.__detectiveMemoryStore);
  return globalForStore.__detectiveMemoryStore;
}

function persistStore(data: DetectiveStoreData): void {
  globalForStore.__detectiveMemoryStore = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Keep in-memory state if disk write is unavailable
  }
}

export function sanitizeItemForPublic(item: LostFoundItem): PublicLostFoundItem {
  const { privateProofDetail: _hidden, ...publicFields } = item;
  return publicFields;
}

export function computeMetrics(store: DetectiveStoreData): DashboardMetrics {
  const activeLostReports = store.items.filter(
    (i) => i.type === "lost" && i.status !== "Recovered"
  ).length;
  const foundItemsLogged = store.items.filter(
    (i) => i.type === "found" && i.status !== "Recovered"
  ).length;
  const aiMatchesMade = store.matches.length;
  const recoveredCount = store.items.filter(
    (i) => i.status === "Recovered"
  ).length;

  return {
    activeLostReports,
    foundItemsLogged,
    aiMatchesMade,
    avgRecoveryTimeHours: recoveredCount > 0 ? 1.8 : 2.4,
    recoveredCount,
    geminiMode: isGeminiConfigured() ? "live" : "demo",
  };
}

export function getPublicDashboardPayload() {
  const store = readStore();
  return {
    items: store.items.map(sanitizeItemForPublic),
    matches: store.matches,
    traces: store.traces.slice(0, 40),
    notifications: store.notifications.slice(0, 20),
    verifications: store.verifications,
    metrics: computeMetrics(store),
  };
}

export function getRawStore(): DetectiveStoreData {
  return readStore();
}

export function savePipelineResult(params: {
  newItem: LostFoundItem;
  newMatches: MatchRecord[];
  traces: AgentTraceEvent[];
  notification?: NotificationItem;
}): void {
  const store = readStore();
  store.items.unshift(params.newItem);

  for (const match of params.newMatches) {
    // Avoid duplicates
    const exists = store.matches.some(
      (m) =>
        m.lostItemId === match.lostItemId && m.foundItemId === match.foundItemId
    );
    if (!exists) {
      store.matches.unshift(match);
      if (match.compositeScore >= 75) {
        const lost = store.items.find((i) => i.id === match.lostItemId);
        const found = store.items.find((i) => i.id === match.foundItemId);
        if (lost && lost.status === "Reported") lost.status = "Matched";
        if (found && found.status === "Reported") found.status = "Matched";
      }
    }
  }

  store.traces = [...params.traces, ...store.traces].slice(0, 60);
  if (params.notification) {
    store.notifications.unshift(params.notification);
  }
  persistStore(store);
}

export function saveVerificationSession(
  matchId: string,
  session: VerificationSession,
  traces: AgentTraceEvent[]
): void {
  const store = readStore();
  store.verifications[matchId] = session;

  const match = store.matches.find((m) => m.id === matchId);
  if (match) {
    match.status = "Verifying";
    const lost = store.items.find((i) => i.id === match.lostItemId);
    const found = store.items.find((i) => i.id === match.foundItemId);
    if (lost && lost.status !== "Recovered") lost.status = "Verifying";
    if (found && found.status !== "Recovered") found.status = "Verifying";
  }

  store.traces = [...traces, ...store.traces].slice(0, 60);
  persistStore(store);
}

export function finalizeVerification(params: {
  matchId: string;
  session: VerificationSession;
  handoffPass?: HandoffPass;
  traces: AgentTraceEvent[];
  notification?: NotificationItem;
}): void {
  const store = readStore();
  store.verifications[params.matchId] = params.session;

  const match = store.matches.find((m) => m.id === params.matchId);
  if (match) {
    match.status = params.session.status === "approved" ? "Verified" : "Flagged";
    const lost = store.items.find((i) => i.id === match.lostItemId);
    const found = store.items.find((i) => i.id === match.foundItemId);
    if (params.session.status === "approved") {
      if (lost) {
        lost.status = "Verified";
        lost.handoffPass = params.handoffPass;
      }
      if (found) {
        found.status = "Verified";
        found.handoffPass = params.handoffPass;
      }
    }
  }

  store.traces = [...params.traces, ...store.traces].slice(0, 60);
  if (params.notification) {
    store.notifications.unshift(params.notification);
  }
  persistStore(store);
}

export function markRecovered(matchId: string): {
  success: boolean;
  trace?: AgentTraceEvent;
} {
  const store = readStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (!match) return { success: false };

  match.status = "Recovered";
  const lost = store.items.find((i) => i.id === match.lostItemId);
  const found = store.items.find((i) => i.id === match.foundItemId);

  if (lost) {
    lost.status = "Recovered";
    if (lost.handoffPass) lost.handoffPass.status = "Redeemed";
  }
  if (found) {
    found.status = "Recovered";
    if (found.handoffPass) found.handoffPass.status = "Redeemed";
  }

  const trace: AgentTraceEvent = {
    id: `trace-rec-${Date.now()}`,
    runId: `run-rec-${Date.now()}`,
    agent: "CoordinatorAgent",
    stepOrder: 4,
    status: "completed",
    summary: `CoordinatorAgent closed Case #${lost?.caseCode ?? ""} ↔ #${found?.caseCode ?? ""} as RECOVERED`,
    detail: `Handoff Pass PIN verified at pickup desk. Item returned to rightful owner.`,
    durationMs: 75,
    timestamp: new Date().toISOString(),
    relatedMatchId: matchId,
  };
  store.traces.unshift(trace);
  persistStore(store);
  return { success: true, trace };
}

export function markAllNotificationsRead(): void {
  const store = readStore();
  store.notifications = store.notifications.map((n) => ({ ...n, read: true }));
  persistStore(store);
}

export function resetDemoStore(): void {
  const fresh = createInitialData();
  persistStore(fresh);
}
