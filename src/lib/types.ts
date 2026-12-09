export type ItemType = "lost" | "found";

export type ItemStatus =
  | "Reported"
  | "Matched"
  | "Verifying"
  | "Verified"
  | "Recovered";

export type CampusZoneId =
  | "main-library"
  | "library-cafe"
  | "science-block"
  | "student-union"
  | "cafeteria"
  | "sports-complex";

export type ItemCategory =
  | "Electronics"
  | "Wallets & IDs"
  | "Bottles & Gear"
  | "Bags & Sleeves"
  | "Keys & Access"
  | "Clothing"
  | "Books & Notes"
  | "Other";

export interface ExtractedAttributes {
  category: ItemCategory;
  primaryColor: string;
  secondaryColor?: string;
  brandModel: string;
  material: string;
  uniqueMarks: string[];
  ocrMasked?: string;
  piiDetected: boolean;
  keywords: string[];
}

export interface HandoffPass {
  passId: string;
  pin: string;
  qrPayload: string;
  pickupLocation: string;
  deskHours: string;
  issuedAt: string;
  expiresAt: string;
  status: "Active" | "Redeemed";
}

export interface LostFoundItem {
  id: string;
  caseCode: string;
  type: ItemType;
  title: string;
  description: string;
  zoneId: CampusZoneId;
  subLocation: string;
  timestamp: string;
  imageUrl: string;
  attributes: ExtractedAttributes;
  /** Stored only on server; omitted from public API payloads */
  privateProofDetail?: string;
  hasPrivateProof: boolean;
  status: ItemStatus;
  reporterAlias: string;
  createdAt: string;
  handoffPass?: HandoffPass;
}

export type PublicLostFoundItem = Omit<LostFoundItem, "privateProofDetail">;

export interface MatchRecord {
  id: string;
  lostItemId: string;
  foundItemId: string;
  compositeScore: number; // 0-100
  visualScore: number; // 0-100 (45% weight)
  locationScore: number; // 0-100 (30% weight)
  timeScore: number; // 0-100 (25% weight)
  reasoning: string;
  matchedAttributes: string[];
  status:
    | "Suggested"
    | "Notified"
    | "Verifying"
    | "Verified"
    | "Flagged"
    | "Recovered";
  createdAt: string;
}

export type AgentName =
  | "VisionAgent"
  | "MatcherAgent"
  | "VerifierAgent"
  | "CoordinatorAgent";

export interface AgentTraceEvent {
  id: string;
  runId: string;
  agent: AgentName;
  stepOrder: number;
  status: "completed" | "warning" | "flagged";
  summary: string;
  detail: string;
  durationMs: number;
  timestamp: string;
  relatedItemId?: string;
  relatedMatchId?: string;
}

export interface VerificationQuestion {
  id: string;
  question: string;
  hint: string;
  expectedKeywords: string[];
  source: "private_proof" | "visual_mark" | "ocr_context";
}

export interface VerificationSession {
  id: string;
  matchId: string;
  questions: VerificationQuestion[];
  answers: { questionId: string; answer: string }[];
  status: "pending" | "approved" | "flagged";
  score: number;
  feedback: string;
  createdAt: string;
  evaluatedAt?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  matchId: string;
  confidence: number;
  createdAt: string;
  read: boolean;
}

export interface DashboardMetrics {
  activeLostReports: number;
  foundItemsLogged: number;
  aiMatchesMade: number;
  avgRecoveryTimeHours: number;
  recoveredCount: number;
  geminiMode: "live" | "demo";
}
