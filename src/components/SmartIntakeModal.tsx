"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  Eye,
  Loader2,
  Lock,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { CAMPUS_ZONE_LIST } from "@/lib/campusGraph";
import {
  CampusZoneId,
  ExtractedAttributes,
  ItemType,
} from "@/lib/types";

interface SmartIntakeModalProps {
  mode: ItemType;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted: (payload: {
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
  }) => Promise<void>;
  isSubmitting: boolean;
}

const SAMPLE_PRESETS: Record<
  ItemType,
  {
    label: string;
    title: string;
    description: string;
    zoneId: CampusZoneId;
    subLocation: string;
    imageUrl: string;
    privateProofDetail?: string;
  }
> = {
  lost: {
    label: "Demo: Lost Red Carabiner Keys (matches #FD-204)",
    title: "Silver Keyring with Red Carabiner & Bike Key",
    description:
      "Left my Kryptonite U-lock bike key and two silver keys clipped to a red climbing carabiner with a black NFC gym fob at the Cafeteria patio.",
    zoneId: "cafeteria",
    subLocation: "Patio Table near South Doors",
    imageUrl: "/demo-items/keys-found.svg",
  },
  found: {
    label: "Demo: Found Gray 14\" Laptop Sleeve (matches #LF-104)",
    title: 'Charcoal Gray 14" Tomtoc Laptop Sleeve',
    description:
      "Found a padded slate gray 14-inch zippered laptop sleeve on the bench at Sports Complex locker room. Has a front accessory pouch and diamond logo.",
    zoneId: "sports-complex",
    subLocation: "Locker Room Bench Row 3",
    imageUrl: "/demo-items/laptop-sleeve-lost.svg",
    privateProofDetail:
      "Inside the front zippered pocket is a silver Anker USB-C hub and a black braided 6ft cable with a green velcro strap.",
  },
};

export function SmartIntakeModal({
  mode,
  isOpen,
  onClose,
  onSubmitted,
  isSubmitting,
}: SmartIntakeModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [zoneId, setZoneId] = useState<CampusZoneId>("main-library");
  const [subLocation, setSubLocation] = useState("");
  const [timestamp, setTimestamp] = useState("2026-12-09T10:30");
  const [privateProofDetail, setPrivateProofDetail] = useState("");
  const [reporterAlias, setReporterAlias] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>();
  const [fileName, setFileName] = useState<string | undefined>();
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [visionAttributes, setVisionAttributes] =
    useState<ExtractedAttributes | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const runVisionAutoFill = async (
    imgUrl?: string,
    fName?: string,
    overrideTitle?: string,
    overrideDesc?: string
  ) => {
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: overrideTitle ?? title,
          description: overrideDesc ?? description,
          imageDataUrl: imgUrl,
          fileName: fName,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (!overrideTitle && !title.trim() && data.suggestedTitle) {
          setTitle(data.suggestedTitle);
        }
        if (!overrideDesc && !description.trim() && data.suggestedDescription) {
          setDescription(data.suggestedDescription);
        }
        if (data.attributes) {
          setVisionAttributes(data.attributes);
        }
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = String(e.target?.result || "");
      setImageDataUrl(dataUrl);
      await runVisionAutoFill(dataUrl, file.name);
    };
    reader.readAsDataURL(file);
  };

  const applySamplePreset = async () => {
    const preset = SAMPLE_PRESETS[mode];
    setTitle(preset.title);
    setDescription(preset.description);
    setZoneId(preset.zoneId);
    setSubLocation(preset.subLocation);
    setImageDataUrl(preset.imageUrl);
    if (preset.privateProofDetail) {
      setPrivateProofDetail(preset.privateProofDetail);
    }
    await runVisionAutoFill(
      undefined,
      preset.title,
      preset.title,
      preset.description
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitted({
      type: mode,
      title: title || "Unidentified Campus Item",
      description:
        description || "Submitted via Lost & Found Detective intake.",
      zoneId,
      subLocation: subLocation || "Main Entrance",
      timestamp: new Date(timestamp).toISOString(),
      imageDataUrl,
      fileName,
      privateProofDetail: mode === "found" ? privateProofDetail : undefined,
      reporterAlias: reporterAlias || (mode === "lost" ? "Student Owner" : "Campus Finder"),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-6"
      >
        {/* Modal Header */}
        <div
          className={`px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between ${
            mode === "lost"
              ? "bg-rose-50/70 dark:bg-rose-950/30"
              : "bg-emerald-50/70 dark:bg-emerald-950/30"
          }`}
        >
          <div>
            <span
              className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                mode === "lost"
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200"
              }`}
            >
              {mode === "lost" ? "Lost Item Report" : "Found Item Submission"}
            </span>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {mode === "lost"
                ? "Report a Lost Item to Detective AI"
                : "Log a Found Item for Owner Matching"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Quick Demo Sample Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/60 dark:bg-indigo-950/30 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-indigo-800 dark:text-indigo-200">
              <Sparkles className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Want to test a high-confidence match right away?</span>
            </div>
            <button
              type="button"
              onClick={applySamplePreset}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            >
              {SAMPLE_PRESETS[mode].label}
            </button>
          </div>

          {/* Drag & Drop Photo Upload + AI Auto-Fill */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Item Photo (Triggers VisionAgent Auto-Fill)
              </label>
              <button
                type="button"
                onClick={() => runVisionAutoFill(imageDataUrl, fileName)}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>
                  {isAnalyzing
                    ? "VisionAgent scanning..."
                    : "Run VisionAgent Auto-Fill"}
                </span>
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-4 transition-colors flex items-center gap-4 ${
                isDragging
                  ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30"
                  : "border-slate-300 dark:border-slate-700 hover:border-blue-400 bg-slate-50/70 dark:bg-slate-950/50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              {imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="Uploaded preview"
                  className="w-24 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-slate-400" />
                  {imageDataUrl
                    ? fileName || "Demo sample photo attached"
                    : "Drag & drop an item photo or click to upload"}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  VisionAgent extracts Category, Colors, Brand, Unique Marks,
                  and auto-masks PII from any visible IDs.
                </p>
              </div>
            </div>

            {/* Live VisionAgent Extracted Pill Preview */}
            {visionAttributes && (
              <div className="mt-2.5 rounded-xl border border-cyan-200 dark:border-cyan-900 bg-cyan-50/60 dark:bg-cyan-950/30 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    VisionAgent Extracted Attributes
                  </span>
                  {visionAttributes.piiDetected && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      PII Auto-Masked
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-cyan-200/70 dark:border-cyan-800">
                    {visionAttributes.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-cyan-200/70 dark:border-cyan-800">
                    {visionAttributes.primaryColor}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-cyan-200/70 dark:border-cyan-800">
                    {visionAttributes.brandModel}
                  </span>
                  {visionAttributes.uniqueMarks.map((mark) => (
                    <span
                      key={mark}
                      className="px-2 py-0.5 rounded bg-cyan-100/80 dark:bg-cyan-900/50 text-cyan-900 dark:text-cyan-100"
                    >
                      {mark}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Item Title & Description */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Item Title *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Navy Hydro Flask 32oz w/ Astronaut Sticker"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description &amp; Identifying Marks *
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Color, brand, scratches, stickers, keychains, or any visible text (IDs are automatically masked publicly)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Location Zone & DateTime */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Campus Zone *
              </label>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value as CampusZoneId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {CAMPUS_ZONE_LIST.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Exact Spot / Room
              </label>
              <input
                value={subLocation}
                onChange={(e) => setSubLocation(e.target.value)}
                placeholder="e.g., 2nd Floor Quiet Wing"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Date &amp; Time {mode === "lost" ? "Last Seen" : "Found"}
              </label>
              <input
                type="datetime-local"
                value={timestamp}
                onChange={(e) => setTimestamp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Your Name / Desk Alias
              </label>
              <input
                value={reporterAlias}
                onChange={(e) => setReporterAlias(e.target.value)}
                placeholder="e.g., Jordan M."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Private Proof Detail for Found Items */}
          {mode === "found" && (
            <div className="rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/30 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-800 dark:text-violet-300">
                <Lock className="w-3.5 h-3.5" />
                <span>Private Proof Detail (Hidden from Public View)</span>
              </div>
              <p className="text-[11px] text-violet-700/80 dark:text-violet-300/80 mt-0.5 mb-2">
                Only VerifierAgent sees this to generate ownership challenge
                questions (e.g., lockscreen wallpaper, hidden pocket item,
                serial digits).
              </p>
              <input
                value={privateProofDetail}
                onChange={(e) => setPrivateProofDetail(e.target.value)}
                placeholder="e.g., Lockscreen is a golden retriever; silver key inside zipper pocket"
                className="w-full px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition-all disabled:opacity-60 ${
                mode === "lost"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Running 4-Agent Pipeline...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {mode === "lost"
                      ? "Submit & Scan for Matches"
                      : "Log Found Item & Match"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
