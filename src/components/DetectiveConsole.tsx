"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  GitMerge,
  Loader2,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { AgentName, AgentTraceEvent } from "@/lib/types";

interface DetectiveConsoleProps {
  traces: AgentTraceEvent[];
  isRunning: boolean;
  isOpen: boolean;
  onClose: () => void;
  highlightedRunId?: string | null;
}

const AGENT_META: Record<
  AgentName,
  {
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    ring: string;
    badge: string;
    role: string;
  }
> = {
  VisionAgent: {
    icon: Eye,
    color: "text-cyan-600 dark:text-cyan-400",
    ring: "border-cyan-400 bg-cyan-50 dark:bg-cyan-950/60",
    badge:
      "bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800",
    role: "Multimodal Attribute & PII Extractor",
  },
  MatcherAgent: {
    icon: GitMerge,
    color: "text-blue-600 dark:text-blue-400",
    ring: "border-blue-400 bg-blue-50 dark:bg-blue-950/60",
    badge:
      "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    role: "45% Visual · 30% Zone · 25% Time",
  },
  VerifierAgent: {
    icon: ShieldCheck,
    color: "text-violet-600 dark:text-violet-400",
    ring: "border-violet-400 bg-violet-50 dark:bg-violet-950/60",
    badge:
      "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
    role: "Hidden Proof Anti-Fraud Guard",
  },
  CoordinatorAgent: {
    icon: Send,
    color: "text-emerald-600 dark:text-emerald-400",
    ring: "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
    badge:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    role: "Alerts & Campus Handoff Pass",
  },
};

const PIPELINE_AGENTS: AgentName[] = [
  "VisionAgent",
  "MatcherAgent",
  "VerifierAgent",
  "CoordinatorAgent",
];

export function DetectiveConsole({
  traces,
  isRunning,
  isOpen,
  onClose,
  highlightedRunId,
}: DetectiveConsoleProps) {
  const latestAgent = traces[0]?.agent;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Subtle backdrop for slide-over drawer */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-900/20 dark:bg-slate-950/50 backdrop-blur-[1px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Unified Light/Dark Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    Live Agent Detective Console
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    4-Agent Orchestration Pipeline Trace
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
                aria-label="Close console"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Connected 4-Agent Progress Stepper */}
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="relative flex items-center justify-between">
                {/* Connecting Progress Line */}
                <div className="absolute left-6 right-6 top-4 h-0.5 bg-slate-200 dark:bg-slate-800">
                  <motion.div
                    className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-emerald-500"
                    initial={{ width: "0%" }}
                    animate={{
                      width: isRunning
                        ? "65%"
                        : latestAgent === "CoordinatorAgent"
                          ? "100%"
                          : latestAgent === "VerifierAgent"
                            ? "66%"
                            : latestAgent === "MatcherAgent"
                              ? "33%"
                              : "100%",
                    }}
                    transition={{ duration: 0.45 }}
                  />
                </div>

                {PIPELINE_AGENTS.map((agentName, i) => {
                  const meta = AGENT_META[agentName];
                  const Icon = meta.icon;
                  const isActivePulse =
                    isRunning || latestAgent === agentName;

                  return (
                    <div
                      key={agentName}
                      className="relative z-10 flex flex-col items-center gap-1.5"
                      title={meta.role}
                    >
                      <div
                        className={`relative w-8 h-8 rounded-full border-2 flex items-center justify-center bg-white dark:bg-slate-900 transition-all ${
                          isActivePulse
                            ? `${meta.ring} shadow-sm`
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {isActivePulse && (
                          <span
                            className={`absolute inset-0 rounded-full animate-ping opacity-25 ${
                              isRunning ? "bg-blue-500" : "bg-emerald-500"
                            }`}
                          />
                        )}
                        {isRunning ? (
                          <Loader2
                            className={`w-3.5 h-3.5 animate-spin ${meta.color}`}
                          />
                        ) : (
                          <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                        {i + 1}. {agentName.replace("Agent", "")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Running Banner */}
            {isRunning && (
              <div className="px-5 py-2.5 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-900 flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="font-medium">
                  Agents collaborating on multimodal &amp; spatial match...
                </span>
              </div>
            )}

            {/* Trace Stream */}
            <div className="p-4 space-y-2.5 flex-1 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30">
              <AnimatePresence initial={false}>
                {traces.map((trace) => {
                  const meta = AGENT_META[trace.agent];
                  const Icon = meta.icon;
                  const isHighlighted =
                    highlightedRunId && trace.runId === highlightedRunId;

                  return (
                    <motion.div
                      key={trace.id}
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`rounded-xl border p-3.5 text-xs transition-colors bg-white dark:bg-slate-900 ${
                        isHighlighted
                          ? "border-blue-400 ring-2 ring-blue-500/15 dark:border-blue-600"
                          : "border-slate-200/90 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${meta.badge}`}
                        >
                          <Icon className="w-3 h-3" />
                          {trace.agent}
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          <span>{trace.durationMs} ms</span>
                          {trace.status === "completed" ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          )}
                        </div>
                      </div>
                      <p className="mt-2 font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {trace.summary}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed font-mono">
                        {trace.detail}
                      </p>
                      <div className="mt-1.5 text-[10px] font-mono text-slate-400">
                        {new Date(trace.timestamp).toLocaleTimeString()}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
