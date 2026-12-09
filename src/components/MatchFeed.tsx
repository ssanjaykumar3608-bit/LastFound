"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { CAMPUS_ZONES } from "@/lib/campusGraph";
import {
  CampusZoneId,
  ItemStatus,
  MatchRecord,
  PublicLostFoundItem,
} from "@/lib/types";

interface MatchFeedProps {
  items: PublicLostFoundItem[];
  matches: MatchRecord[];
  selectedZone: CampusZoneId | "all";
  onOpenVerify: (match: MatchRecord) => void;
  onInspectItem: (item: PublicLostFoundItem) => void;
  onInspectMatchTrace: (match: MatchRecord) => void;
}

type FeedFilter = "matches" | "all" | "lost" | "found";

const STATUS_BADGE: Record<ItemStatus | "Flagged", string> = {
  Reported:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  Matched:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800",
  Verifying:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
  Verified:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
  Recovered:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800",
  Flagged:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800",
};

function ConfidenceRing({
  score,
  size = "md",
}: {
  score: number;
  size?: "sm" | "md";
}) {
  const isSmall = size === "sm";
  const radius = isSmall ? 8 : 22;
  const view = isSmall ? 22 : 56;
  const center = view / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const strokeColor =
    score >= 85 ? "#10b981" : score >= 75 ? "#3b82f6" : "#f59e0b";

  if (isSmall) {
    return (
      <svg className="w-4 h-4 -rotate-90 shrink-0" viewBox="0 0 22 22">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-blue-200 dark:text-blue-900"
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
    );
  }

  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-xs font-bold font-mono text-slate-900 dark:text-white">
        {score}%
      </span>
    </div>
  );
}

export function MatchFeed({
  items,
  matches,
  selectedZone,
  onOpenVerify,
  onInspectItem,
  onInspectMatchTrace,
}: MatchFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>("matches");
  const [searchQuery, setSearchQuery] = useState("");

  const itemMap = useMemo(() => {
    const map = new Map<string, PublicLostFoundItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const bestMatchByItemId = useMemo(() => {
    const map = new Map<string, MatchRecord>();
    for (const m of matches) {
      const prevLost = map.get(m.lostItemId);
      if (!prevLost || m.compositeScore > prevLost.compositeScore) {
        map.set(m.lostItemId, m);
      }
      const prevFound = map.get(m.foundItemId);
      if (!prevFound || m.compositeScore > prevFound.compositeScore) {
        map.set(m.foundItemId, m);
      }
    }
    return map;
  }, [matches]);

  const zoneScopedItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedZone !== "all" && item.zoneId !== selectedZone) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.title} ${item.description} ${item.caseCode} ${item.attributes.brandModel} ${item.attributes.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedZone, searchQuery]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      const lost = itemMap.get(m.lostItemId);
      const found = itemMap.get(m.foundItemId);
      if (!lost || !found) return false;
      if (
        selectedZone !== "all" &&
        lost.zoneId !== selectedZone &&
        found.zoneId !== selectedZone
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${lost.title} ${found.title} ${lost.caseCode} ${found.caseCode} ${m.reasoning}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, itemMap, selectedZone, searchQuery]);

  const filteredItems = useMemo(() => {
    if (filter === "lost")
      return zoneScopedItems.filter((i) => i.type === "lost");
    if (filter === "found")
      return zoneScopedItems.filter((i) => i.type === "found");
    return zoneScopedItems;
  }, [zoneScopedItems, filter]);

  const lostCount = zoneScopedItems.filter((i) => i.type === "lost").length;
  const foundCount = zoneScopedItems.filter((i) => i.type === "found").length;

  const segments: {
    id: FeedFilter;
    label: string;
    count: number;
    icon?: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "matches",
      label: "AI Match Case Files",
      count: filteredMatches.length,
      icon: Sparkles,
    },
    { id: "all", label: "All Items", count: zoneScopedItems.length },
    { id: "lost", label: "Lost", count: lostCount },
    { id: "found", label: "Found", count: foundCount },
  ];

  return (
    <div className="space-y-4">
      {/* Single Unified Segmented Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-sm w-fit">
          {segments.map((seg) => {
            const Icon = seg.icon;
            const active = filter === seg.id;
            return (
              <button
                key={seg.id}
                onClick={() => setFilter(seg.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? "bg-slate-900 text-white dark:bg-blue-600"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{seg.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {seg.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items, #IDs, zones..."
            className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
          />
        </div>
      </div>

      {/* View 1: AI Match Case Files */}
      {filter === "matches" && (
        <div className="grid grid-cols-1 gap-4">
          {filteredMatches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No AI matches found for the current zone or search filter.
            </div>
          ) : (
            filteredMatches.map((match) => {
              const lost = itemMap.get(match.lostItemId)!;
              const found = itemMap.get(match.foundItemId)!;
              const isVerified =
                match.status === "Verified" || match.status === "Recovered";

              return (
                <motion.div
                  key={match.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <ConfidenceRing score={match.compositeScore} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold font-mono tracking-tight text-slate-900 dark:text-white">
                            #{lost.caseCode} ↔ #{found.caseCode}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                              STATUS_BADGE[
                                match.status === "Notified" ||
                                match.status === "Suggested"
                                  ? "Matched"
                                  : match.status
                              ]
                            }`}
                          >
                            {match.status === "Notified"
                              ? "Matched (Alert Sent)"
                              : match.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 max-w-2xl">
                          {match.reasoning}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onInspectMatchTrace(match)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Trace Log
                      </button>
                      <button
                        onClick={() => onOpenVerify(match)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white shadow-sm transition-colors ${
                          isVerified
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-blue-600 hover:bg-blue-700"
                        }`}
                      >
                        {isVerified ? (
                          <>
                            <Ticket className="w-3.5 h-3.5" />
                            <span>View Handoff Pass</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify Ownership</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Paired Thumbnails & Breakdown Bars */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div
                      onClick={() => onInspectItem(lost)}
                      className="md:col-span-4 cursor-pointer rounded-xl border border-rose-200/70 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-2.5 flex items-center gap-3 hover:border-rose-400 transition-colors"
                    >
                      <img
                        src={lost.imageUrl}
                        alt={lost.title}
                        className="w-16 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-900/70 dark:text-rose-200 text-[10px] font-bold">
                            LOST
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            #{lost.caseCode}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                          {lost.title}
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {CAMPUS_ZONES[lost.zoneId].shortName}
                        </p>
                      </div>
                    </div>

                    <div className="hidden md:flex md:col-span-1 justify-center">
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>

                    <div
                      onClick={() => onInspectItem(found)}
                      className="md:col-span-4 cursor-pointer rounded-xl border border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-2.5 flex items-center gap-3 hover:border-emerald-400 transition-colors"
                    >
                      <img
                        src={found.imageUrl}
                        alt={found.title}
                        className="w-16 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200 text-[10px] font-bold">
                            FOUND
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            #{found.caseCode}
                          </span>
                          {found.hasPrivateProof && (
                            <span title="Hidden Private Proof Detail secured">
                              <Lock className="w-3 h-3 text-violet-500" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                          {found.title}
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {CAMPUS_ZONES[found.zoneId].shortName}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-3 space-y-2 text-[11px]">
                      <div>
                        <div className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                          <span>Visual &amp; Semantic (45%)</span>
                          <span className="font-mono">{match.visualScore}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-cyan-500"
                            style={{ width: `${match.visualScore}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                          <span>Zone Proximity (30%)</span>
                          <span className="font-mono">
                            {match.locationScore}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${match.locationScore}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                          <span>Time Window (25%)</span>
                          <span className="font-mono">{match.timeScore}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${match.timeScore}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* View 2: Case File Item Cards Grid (All / Lost / Found) */}
      {filter !== "matches" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No items match the current zone or filter.
            </div>
          ) : (
            filteredItems.map((item) => {
              const linkedMatch = bestMatchByItemId.get(item.id);

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden shadow-sm hover:shadow-md hover:border-blue-400/70 transition-all flex flex-col"
                >
                  {/* Thumbnail with solid high-contrast LOST / FOUND pill */}
                  <div className="relative h-40 bg-slate-100 dark:bg-slate-950 overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <div className="absolute top-2.5 left-2.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide shadow-sm border ${
                          item.type === "lost"
                            ? "bg-rose-100 text-rose-900 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800"
                            : "bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800"
                        }`}
                      >
                        {item.type === "lost" ? "LOST" : "FOUND"}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border backdrop-blur-sm shadow-sm ${
                          STATUS_BADGE[item.status]
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    {item.attributes.piiDetected && (
                      <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-amber-300 text-[10px] font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        PII Masked
                      </div>
                    )}
                  </div>

                  {/* Card Body with Clear Hierarchy */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2">
                      {/* Card Header Row: Monospace Case ID + Radial Confidence Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                            #{item.caseCode}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.attributes.category}
                          </span>
                        </div>

                        {linkedMatch && (
                          <button
                            type="button"
                            onClick={() => onOpenVerify(linkedMatch)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-[11px] font-bold font-mono text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors shrink-0"
                            title="Open Ownership Verification for this match"
                          >
                            <ConfidenceRing
                              score={linkedMatch.compositeScore}
                              size="sm"
                            />
                            <span>{linkedMatch.compositeScore}% AI Match</span>
                          </button>
                        )}
                      </div>

                      <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white line-clamp-1">
                        {item.title}
                      </h3>

                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>

                      {/* Location & Monospace Timestamp */}
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          {CAMPUS_ZONES[item.zoneId].shortName}
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[10px] shrink-0">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.attributes.uniqueMarks.slice(0, 2).map((mark) => (
                          <span
                            key={mark}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            {mark}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Full-Width Subtle Outline Action Button */}
                    <button
                      type="button"
                      onClick={() => onInspectItem(item)}
                      className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Inspect Case</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
