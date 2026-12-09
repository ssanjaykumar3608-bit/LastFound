"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Clock,
  Eye,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import { CAMPUS_ZONES } from "@/lib/campusGraph";
import { AgentTraceEvent, PublicLostFoundItem } from "@/lib/types";

interface ItemDetailModalProps {
  item: PublicLostFoundItem | null;
  traces: AgentTraceEvent[];
  onClose: () => void;
}

export function ItemDetailModal({
  item,
  traces,
  onClose,
}: ItemDetailModalProps) {
  if (!item) return null;

  const relatedTraces = traces.filter((t) => t.relatedItemId === item.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-6"
      >
        <div className="relative h-48 bg-slate-100 dark:bg-slate-950">
          <img
            src={item.imageUrl}
            alt={item.title}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-4 flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                item.type === "lost"
                  ? "bg-rose-600 text-white"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {item.type} · #{item.caseCode}
            </span>
            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-900/80 text-white">
              {item.status}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {item.title}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                Location
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {CAMPUS_ZONES[item.zoneId].name}
              </div>
              <div className="text-[11px] text-slate-500">{item.subLocation}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Timestamp
              </div>
              <div className="font-semibold font-mono text-slate-900 dark:text-white mt-0.5">
                {new Date(item.timestamp).toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">
                By {item.reporterAlias}
              </div>
            </div>
          </div>

          {/* VisionAgent Extracted Attributes */}
          <div className="rounded-xl border border-cyan-200 dark:border-cyan-900 bg-cyan-50/50 dark:bg-cyan-950/25 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                <Eye className="w-4 h-4" />
                VisionAgent Metadata
              </span>
              {item.hasPrivateProof && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                  <Lock className="w-3 h-3" />
                  Private Proof Locked
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-500">Category:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {item.attributes.category}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Brand/Model:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {item.attributes.brandModel}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Color:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {item.attributes.primaryColor}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Material:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {item.attributes.material}
                </strong>
              </div>
            </div>

            {item.attributes.ocrMasked && (
              <div className="rounded-lg bg-slate-900 text-amber-300 px-3 py-2 font-mono text-[11px] flex items-center justify-between">
                <span>OCR: {item.attributes.ocrMasked}</span>
                <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  PII Safe
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {item.attributes.uniqueMarks.map((mark) => (
                <span
                  key={mark}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 text-[11px]"
                >
                  <Tag className="w-3 h-3 text-cyan-600" />
                  {mark}
                </span>
              ))}
            </div>
          </div>

          {relatedTraces.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Agent Logs for #{item.caseCode}
              </h4>
              {relatedTraces.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-[11px]"
                >
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {t.agent}:{" "}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {t.summary}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
