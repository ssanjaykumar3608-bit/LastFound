"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  PackagePlus,
  SearchX,
  Sparkles,
} from "lucide-react";
import type { AssistantAction } from "@/agents/assistantAgent";
import { CampusZoneMap } from "@/components/CampusZoneMap";
import { DetectiveAssistant } from "@/components/DetectiveAssistant";
import { DetectiveConsole } from "@/components/DetectiveConsole";
import { Header } from "@/components/Header";
import { ItemDetailModal } from "@/components/ItemDetailModal";
import { MatchFeed } from "@/components/MatchFeed";
import { MetricsBar } from "@/components/MetricsBar";
import { SmartIntakeModal } from "@/components/SmartIntakeModal";
import { VerificationModal } from "@/components/VerificationModal";
import {
  AgentTraceEvent,
  CampusZoneId,
  DashboardMetrics,
  ItemType,
  MatchRecord,
  NotificationItem,
  PublicLostFoundItem,
  VerificationSession,
} from "@/lib/types";

export interface DashboardPayload {
  items: PublicLostFoundItem[];
  matches: MatchRecord[];
  traces: AgentTraceEvent[];
  notifications: NotificationItem[];
  verifications: Record<string, VerificationSession>;
  metrics: DashboardMetrics;
}

export function DetectiveDashboard({
  initialDashboard,
}: {
  initialDashboard: DashboardPayload;
}) {
  const [dashboard, setDashboard] =
    useState<DashboardPayload>(initialDashboard);
  const [darkMode, setDarkMode] = useState(false);
  const [selectedZone, setSelectedZone] = useState<CampusZoneId | "all">("all");
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [highlightedRunId, setHighlightedRunId] = useState<string | null>(null);
  const [intakeMode, setIntakeMode] = useState<ItemType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifyMatch, setVerifyMatch] = useState<MatchRecord | null>(null);
  const [inspectItem, setInspectItem] = useState<PublicLostFoundItem | null>(
    null
  );
  const [isResetting, setIsResetting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [darkMode]);

  const handleSubmitItem = async (payload: {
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
  }) => {
    setIsSubmitting(true);
    setPipelineRunning(true);
    setConsoleOpen(true);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.dashboard) setDashboard(data.dashboard);
        const firstTraceRunId = data.traces?.[0]?.runId ?? null;
        setHighlightedRunId(firstTraceRunId);
        setIntakeMode(null);

        if (data.matches?.length > 0 && data.matches[0].compositeScore >= 75) {
          showToast(
            `Match Alert! ${data.matches[0].compositeScore}% match detected by MatcherAgent & CoordinatorAgent.`
          );
        } else {
          showToast(
            `Case #${data.item?.caseCode} logged and scanned across all 6 campus zones.`
          );
        }
      }
    } finally {
      setIsSubmitting(false);
      setPipelineRunning(false);
    }
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        if (data.dashboard) setDashboard(data.dashboard);
        setSelectedZone("all");
        setHighlightedRunId(null);
        showToast("Demo environment restored to initial 8 seeded campus cases.");
      }
    } finally {
      setIsResetting(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    await fetch("/api/items", { method: "PATCH" });
    setDashboard((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({
        ...n,
        read: true,
      })),
    }));
  };

  const handleSelectMatchFromNotification = (matchId: string) => {
    const foundMatch = dashboard.matches.find((m) => m.id === matchId);
    if (foundMatch) setVerifyMatch(foundMatch);
  };

  const handleInspectMatchTrace = (match: MatchRecord) => {
    setConsoleOpen(true);
    const related = dashboard.traces.find((t) => t.relatedMatchId === match.id);
    setHighlightedRunId(related?.runId ?? null);
  };

  const handleAssistantAction = (action: AssistantAction) => {
    if (action.type === "open_intake_lost") {
      setIntakeMode("lost");
    } else if (action.type === "open_intake_found") {
      setIntakeMode("found");
    } else if (action.type === "open_verify") {
      const m = dashboard.matches.find((x) => x.id === action.matchId);
      if (m) setVerifyMatch(m);
    } else if (action.type === "inspect_item") {
      const item = dashboard.items.find((x) => x.id === action.itemId);
      if (item) setInspectItem(item);
    } else if (action.type === "filter_zone") {
      setSelectedZone(action.zoneId);
    } else if (action.type === "open_console") {
      setConsoleOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Header
        geminiMode={dashboard.metrics.geminiMode}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        notifications={dashboard.notifications}
        onSelectMatchFromNotification={handleSelectMatchFromNotification}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        consoleOpen={consoleOpen}
        onToggleConsole={() => setConsoleOpen((o) => !o)}
        traceCount={dashboard.traces.length}
        onResetDemo={handleResetDemo}
        isResetting={isResetting}
      />

      {toast && (
        <div className="fixed bottom-20 right-5 z-50 max-w-sm rounded-xl border border-emerald-300 dark:border-emerald-800 bg-slate-900 text-white px-4 py-3 shadow-xl flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-r from-white via-blue-50/40 to-indigo-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 px-4 py-3.5 sm:px-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                4-Agent AI Pipeline
              </span>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                Reuniting Lost Belongings with Multimodal AI &amp; Zero-Trust
                Verification
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              VisionAgent masks PII · MatcherAgent scores campus proximity
              &amp; time · VerifierAgent guards claims · CoordinatorAgent issues
              pickup passes.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIntakeMode("lost")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-rose-500/20 transition-all"
            >
              <SearchX className="w-4 h-4" />
              <span>I Lost Something</span>
            </button>
            <button
              onClick={() => setIntakeMode("found")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-emerald-500/20 transition-all"
            >
              <PackagePlus className="w-4 h-4" />
              <span>I Found Something</span>
            </button>
          </div>
        </motion.section>

        <MetricsBar metrics={dashboard.metrics} />

        <CampusZoneMap
          items={dashboard.items}
          matches={dashboard.matches}
          selectedZone={selectedZone}
          onSelectZone={setSelectedZone}
          onInspectItem={(item) => setInspectItem(item)}
          onOpenVerify={(match) => setVerifyMatch(match)}
        />

        <MatchFeed
          items={dashboard.items}
          matches={dashboard.matches}
          selectedZone={selectedZone}
          onOpenVerify={(match) => setVerifyMatch(match)}
          onInspectItem={(item) => setInspectItem(item)}
          onInspectMatchTrace={handleInspectMatchTrace}
        />
      </main>

      <DetectiveConsole
        traces={dashboard.traces}
        isRunning={pipelineRunning}
        isOpen={consoleOpen}
        onClose={() => setConsoleOpen(false)}
        highlightedRunId={highlightedRunId}
      />

      <SmartIntakeModal
        mode={intakeMode ?? "lost"}
        isOpen={intakeMode !== null}
        onClose={() => setIntakeMode(null)}
        onSubmitted={handleSubmitItem}
        isSubmitting={isSubmitting}
      />

      <VerificationModal
        match={verifyMatch}
        lostItem={dashboard.items.find(
          (i) => i.id === verifyMatch?.lostItemId
        )}
        foundItem={dashboard.items.find(
          (i) => i.id === verifyMatch?.foundItemId
        )}
        existingSession={
          verifyMatch ? dashboard.verifications[verifyMatch.id] : undefined
        }
        onClose={() => setVerifyMatch(null)}
        onDashboardUpdated={(payload) =>
          setDashboard(payload as DashboardPayload)
        }
      />

      <ItemDetailModal
        item={inspectItem}
        traces={dashboard.traces}
        onClose={() => setInspectItem(null)}
      />

      <DetectiveAssistant
        geminiMode={dashboard.metrics.geminiMode}
        onAction={handleAssistantAction}
        selectedZone={selectedZone}
      />
    </div>
  );
}
