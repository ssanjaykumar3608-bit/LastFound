"use client";

import React from "react";
import { motion } from "framer-motion";
import { Clock, PackageCheck, Search, Sparkles } from "lucide-react";
import { DashboardMetrics } from "@/lib/types";

interface MetricsBarProps {
  metrics: DashboardMetrics;
}

export function MetricsBar({ metrics }: MetricsBarProps) {
  const pills = [
    {
      label: "Active Lost",
      value: metrics.activeLostReports,
      icon: Search,
      dot: "bg-rose-500",
      iconClass: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60",
    },
    {
      label: "Found Logged",
      value: metrics.foundItemsLogged,
      icon: PackageCheck,
      dot: "bg-emerald-500",
      iconClass:
        "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      label: "AI Matches",
      value: metrics.aiMatchesMade,
      icon: Sparkles,
      dot: "bg-blue-500",
      iconClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60",
    },
    {
      label: "Avg. Recovery",
      value: `${metrics.avgRecoveryTimeHours}h`,
      sub: `${metrics.recoveredCount} recovered`,
      icon: Clock,
      dot: "bg-amber-500",
      iconClass:
        "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {pills.map((pill, idx) => {
        const Icon = pill.icon;
        return (
          <motion.div
            key={pill.label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.04 }}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 px-3.5 py-2.5 shadow-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`p-1.5 rounded-lg shrink-0 ${pill.iconClass}`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {pill.label}
                </div>
                {pill.sub && (
                  <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                    {pill.sub}
                  </div>
                )}
              </div>
            </div>
            <span className="text-lg font-bold font-mono tracking-tight text-slate-900 dark:text-white shrink-0">
              {pill.value}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
