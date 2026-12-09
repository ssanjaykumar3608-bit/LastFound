"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertOctagon,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  HandoffPass,
  ItemStatus,
  MatchRecord,
  PublicLostFoundItem,
  VerificationSession,
} from "@/lib/types";

interface VerificationModalProps {
  match: MatchRecord | null;
  lostItem?: PublicLostFoundItem;
  foundItem?: PublicLostFoundItem;
  existingSession?: VerificationSession;
  onClose: () => void;
  onDashboardUpdated: (dashboardPayload: unknown) => void;
}

const LIFECYCLE_STEPS: ItemStatus[] = [
  "Reported",
  "Matched",
  "Verifying",
  "Verified",
  "Recovered",
];

/** Deterministic 11x11 SVG QR matrix derived from payload string */
function DeterministicQrSvg({ payload }: { payload: string }) {
  const cells = useMemo(() => {
    const size = 11;
    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array(size).fill(false)
    );
    // Finder squares (top-left, top-right, bottom-left)
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          grid[r0 + r][c0 + c] = !(r === 1 && c === 1);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 3);
    drawFinder(size - 3, 0);

    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 4 && c < 4) ||
          (r < 4 && c >= size - 4) ||
          (r >= size - 4 && c < 4);
        if (!inFinder) {
          hash = Math.imul(hash ^ (r * 31 + c), 16777619);
          grid[r][c] = (hash & 1) === 1;
        }
      }
    }
    return grid;
  }, [payload]);

  return (
    <svg
      viewBox="0 0 110 110"
      className="w-28 h-28 rounded-xl bg-white p-2 border border-slate-200 shadow-sm shrink-0"
      aria-label="Recovery Handoff QR Code"
    >
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c * 10}
              y={r * 10}
              width={9}
              height={9}
              rx={1.5}
              fill="#0f172a"
            />
          ) : null
        )
      )}
    </svg>
  );
}

const DEMO_TRUE_ANSWERS: Record<string, Record<string, string>> = {
  "FD-201": {
    "q-1": "There is a tiny circular NASA patch sticker inside the top lid.",
    "q-2": "The left earbud has a mint-green foam eartip and the right is black.",
  },
  "FD-202": {
    "q-1": "My metro card has a holographic Shiba Inu sticker.",
    "q-2": "A small brass locker key stamped L-42 inside the coin flap.",
    "q-3": "0932 - A. Patel",
  },
  "FD-203": {
    "q-1": "Initials E.K. written in silver Sharpie underneath the base.",
    "q-2": "A small yellow smiley face sticker on the back near the neck.",
  },
};

export function VerificationModal({
  match,
  lostItem,
  foundItem,
  existingSession,
  onClose,
  onDashboardUpdated,
}: VerificationModalProps) {
  const [session, setSession] = useState<VerificationSession | null>(
    existingSession ?? null
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [handoffPass, setHandoffPass] = useState<HandoffPass | undefined>(
    lostItem?.handoffPass ?? foundItem?.handoffPass
  );
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    setHandoffPass(lostItem?.handoffPass ?? foundItem?.handoffPass);

    if (existingSession) {
      setSession(existingSession);
      const map: Record<string, string> = {};
      for (const a of existingSession.answers) map[a.questionId] = a.answer;
      setAnswers(map);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start", matchId: match.id }),
        });
        const data = await res.json();
        if (!cancelled) {
          if (data.session) setSession(data.session);
          if (data.handoffPass) setHandoffPass(data.handoffPass);
          if (data.dashboard) onDashboardUpdated(data.dashboard);
        }
      } catch {
        if (!cancelled) setError("Could not initialize VerifierAgent session.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [match?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!match || !lostItem || !foundItem) return null;

  const currentStatus: ItemStatus =
    foundItem.status === "Recovered" || match.status === "Recovered"
      ? "Recovered"
      : session?.status === "approved" || handoffPass
        ? "Verified"
        : "Verifying";

  const activeStepIdx = LIFECYCLE_STEPS.indexOf(currentStatus);

  const handleSubmitAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      const formatted = session.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || "",
      }));
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          matchId: match.id,
          answers: formatted,
          questions: session.questions,
        }),
      });
      const data = await res.json();
      if (data.session) setSession(data.session);
      if (data.handoffPass) setHandoffPass(data.handoffPass);
      if (data.dashboard) onDashboardUpdated(data.dashboard);
    } catch {
      setError("Evaluation request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRecovered = async () => {
    setRecovering(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "recover", matchId: match.id }),
      });
      const data = await res.json();
      if (data.dashboard) onDashboardUpdated(data.dashboard);
      if (handoffPass) {
        setHandoffPass({ ...handoffPass, status: "Redeemed" });
      }
    } finally {
      setRecovering(false);
    }
  };

  const autofillDemoAnswers = () => {
    const preset = DEMO_TRUE_ANSWERS[foundItem.caseCode];
    if (preset) {
      setAnswers(preset);
      return;
    }
    if (session) {
      const next: Record<string, string> = {};
      for (const q of session.questions) {
        next[q.id] = q.expectedKeywords.slice(0, 3).join(" ");
      }
      setAnswers(next);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-6"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-violet-50 to-blue-50 dark:from-violet-950/40 dark:to-blue-950/40 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-900/70 dark:text-violet-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                VerifierAgent &amp; CoordinatorAgent
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                #{lostItem.caseCode} ↔ #{foundItem.caseCode} ({match.compositeScore}%)
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Ownership Verification &amp; Recovery Handoff
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Stepper: Reported -> Matched -> Verifying -> Verified -> Recovered */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-1">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = idx <= activeStepIdx;
              return (
                <React.Fragment key={step}>
                  <div className="flex flex-col items-center gap-1">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center border ${
                        reached
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-slate-900 text-slate-400 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {reached ? "✓" : idx + 1}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        reached
                          ? "text-slate-900 dark:text-white"
                          : "text-slate-400"
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                  {idx < LIFECYCLE_STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mb-4 ${
                        idx < activeStepIdx
                          ? "bg-emerald-500"
                          : "bg-slate-200 dark:bg-slate-800"
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
              <span>
                VerifierAgent inspecting hidden Private Proof Detail on #
                {foundItem.caseCode}...
              </span>
            </div>
          ) : session?.status === "approved" && handoffPass ? (
            /* Recovery Handoff Pass View */
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    Ownership Verified ({session.score}% Confidence)
                  </p>
                  <p className="text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                    {session.feedback}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-dashed border-blue-300 dark:border-blue-800 bg-gradient-to-br from-slate-50 to-blue-50/50 dark:from-slate-950 dark:to-blue-950/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                      Campus Recovery Handoff Pass
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                      handoffPass.status === "Redeemed" ||
                      currentStatus === "Recovered"
                        ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                    }`}
                  >
                    {currentStatus === "Recovered"
                      ? "REDEEMED · RECOVERED"
                      : handoffPass.passId}
                  </span>
                </div>

                <div className="mt-4 flex flex-col sm:flex-row items-center gap-5">
                  <DeterministicQrSvg payload={handoffPass.qrPayload} />
                  <div className="flex-1 space-y-2.5 text-center sm:text-left">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        6-Digit Recovery PIN
                      </span>
                      <div className="text-3xl font-mono font-extrabold tracking-[0.25em] text-slate-900 dark:text-white mt-0.5">
                        {handoffPass.pin}
                      </div>
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      <p className="flex items-center justify-center sm:justify-start gap-1.5 font-semibold">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        {handoffPass.pickupLocation}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        Desk Hours: {handoffPass.deskHours}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {currentStatus !== "Recovered" ? (
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={handleMarkRecovered}
                    disabled={recovering}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
                  >
                    {recovering ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <PackageCheck className="w-4 h-4" />
                    )}
                    <span>Confirm Pickup &amp; Mark Recovered</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 p-3 text-center text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  Case closed as Recovered! Both #{lostItem.caseCode} and #
                  {foundItem.caseCode} have been archived.
                </div>
              )}
            </div>
          ) : (
            /* Challenge Questions Form */
            <form onSubmit={handleSubmitAnswers} className="space-y-4">
              {/* VerifierAgent Chat Bubble */}
              <div className="rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/60 dark:bg-violet-950/30 p-3.5 flex items-start gap-3">
                <Lock className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                <div className="text-xs flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-violet-900 dark:text-violet-200">
                      VerifierAgent Security Challenge
                    </span>
                    <button
                      type="button"
                      onClick={autofillDemoAnswers}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      Autofill True Owner Demo Answers
                    </button>
                  </div>
                  <p className="text-violet-800/80 dark:text-violet-300/80 mt-1">
                    Answer the hidden-detail questions below based on non-public
                    evidence from Found Report #{foundItem.caseCode} to unlock
                    your pickup PIN.
                  </p>
                </div>
              </div>

              {session?.status === "flagged" && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-rose-900 dark:text-rose-200">
                      Claim Flagged ({session.score}% Match)
                    </p>
                    <p className="text-rose-700 dark:text-rose-300 mt-0.5">
                      {session.feedback} You can retry with accurate details or
                      visit Campus Safety with photo ID.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {session?.questions.map((q, index) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Challenge {index + 1}: {q.question}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Hint: {q.hint}
                    </p>
                    <input
                      required
                      value={answers[q.id] || ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      placeholder="Type your specific answer..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <AlertOctagon className="w-3.5 h-3.5 text-amber-500" />
                  False claims are logged &amp; flagged automatically.
                </span>
                <button
                  type="submit"
                  disabled={submitting || !session}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>VerifierAgent Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Submit Verification</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
