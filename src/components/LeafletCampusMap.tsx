"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { RotateCcw } from "lucide-react";
import { CAMPUS_ZONES, CAMPUS_ZONE_LIST } from "@/lib/campusGraph";
import { CampusZoneId, MatchRecord, PublicLostFoundItem } from "@/lib/types";

interface LeafletCampusMapProps {
  items: PublicLostFoundItem[];
  matches: MatchRecord[];
  selectedZone: CampusZoneId | "all";
  onSelectZone: (zone: CampusZoneId | "all") => void;
}

const EDGES: {
  from: CampusZoneId;
  to: CampusZoneId;
  walk: string;
  t?: number;
}[] = [
  { from: "main-library", to: "library-cafe", walk: "1m", t: 0.5 },
  { from: "library-cafe", to: "sports-complex", walk: "9m", t: 0.45 },
  { from: "main-library", to: "science-block", walk: "4m", t: 0.52 },
  { from: "main-library", to: "cafeteria", walk: "6m", t: 0.5 },
  { from: "science-block", to: "student-union", walk: "5m", t: 0.5 },
  { from: "student-union", to: "cafeteria", walk: "2m", t: 0.5 },
  { from: "library-cafe", to: "student-union", walk: "4m", t: 0.56 },
];

export default function LeafletCampusMap({
  items,
  matches,
  selectedZone,
  onSelectZone,
}: LeafletCampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;

  const fitAllZones = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      CAMPUS_ZONE_LIST.map((z) => [z.lat, z.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [37.4272, -122.1678],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const bounds = L.latLngBounds(
      CAMPUS_ZONE_LIST.map((z) => [z.lat, z.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render zones, edges, walking-time pills, and interactive markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Campus walking graph polylines + bordered walking-time pill badges
    for (const edge of EDGES) {
      const a = CAMPUS_ZONES[edge.from];
      const b = CAMPUS_ZONES[edge.to];
      const isHighlighted =
        selectedZone === edge.from || selectedZone === edge.to;

      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        {
          color: isHighlighted ? "#2563eb" : "#64748b",
          weight: isHighlighted ? 3.5 : 2,
          opacity: isHighlighted ? 0.85 : 0.45,
          dashArray: isHighlighted ? undefined : "6 6",
        }
      ).addTo(group);

      const t = edge.t ?? 0.5;
      const midLat = a.lat + (b.lat - a.lat) * t;
      const midLng = a.lng + (b.lng - a.lng) * t;

      const pillHtml = `<div style="
        display:inline-flex;
        align-items:center;
        justify-content:center;
        padding:2px 7px;
        border-radius:9999px;
        border:2px solid #ffffff;
        background:${isHighlighted ? "#2563eb" : "#f1f5f9"};
        color:${isHighlighted ? "#ffffff" : "#475569"};
        font-family:ui-monospace,SFMono-Regular,monospace;
        font-size:10px;
        font-weight:700;
        box-shadow:0 1px 3px rgba(15,23,42,0.18);
        white-space:nowrap;
        transform:translate(-50%,-50%);
      ">${edge.walk}</div>`;

      L.marker([midLat, midLng], {
        interactive: false,
        icon: L.divIcon({
          className: "leaflet-div-icon",
          html: pillHtml,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);
    }

    // 2. Campus zone footprints + interactive pin cards
    for (const zone of CAMPUS_ZONE_LIST) {
      const zoneItems = items.filter(
        (i) => i.zoneId === zone.id && i.status !== "Recovered"
      );
      const lost = zoneItems.filter((i) => i.type === "lost").length;
      const found = zoneItems.filter((i) => i.type === "found").length;
      const hasMatch = matches.some(
        (m) =>
          m.compositeScore >= 75 &&
          (items.find((i) => i.id === m.lostItemId)?.zoneId === zone.id ||
            items.find((i) => i.id === m.foundItemId)?.zoneId === zone.id)
      );
      const isSelected = selectedZone === zone.id;

      // Zone footprint radius
      L.circle([zone.lat, zone.lng], {
        radius: 65,
        color: zone.color,
        weight: isSelected ? 2.5 : 1.2,
        opacity: isSelected ? 0.75 : 0.35,
        fillColor: zone.color,
        fillOpacity: isSelected ? 0.22 : 0.11,
      }).addTo(group);

      const markerHtml = `
        <button type="button" style="
          transform:translate(-50%,-50%);
          background:${isSelected ? "#2563eb" : "rgba(255,255,255,0.96)"};
          color:${isSelected ? "#ffffff" : "#0f172a"};
          border:${isSelected ? "2px solid #1d4ed8" : "1.5px solid #cbd5e1"};
          border-radius:12px;
          padding:5px 9px;
          box-shadow:${
            isSelected
              ? "0 0 0 4px rgba(59,130,246,0.25), 0 6px 14px rgba(15,23,42,0.2)"
              : "0 3px 8px rgba(15,23,42,0.12)"
          };
          cursor:pointer;
          text-align:left;
          white-space:nowrap;
        ">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="width:8px;height:8px;border-radius:9999px;background:${
              isSelected ? "#ffffff" : zone.color
            };display:inline-block;flex-shrink:0;"></span>
            <span style="font-size:11px;font-weight:700;letter-spacing:-0.01em;">${
              zone.shortName
            }</span>
            ${
              hasMatch
                ? `<span style="width:7px;height:7px;border-radius:9999px;background:${
                    isSelected ? "#fde047" : "#10b981"
                  };display:inline-block;"></span>`
                : ""
            }
          </div>
          <div style="margin-top:2px;font-family:ui-monospace,SFMono-Regular,monospace;font-size:10px;opacity:0.85;">
            ${lost}L · ${found}F
          </div>
        </button>
      `;

      const marker = L.marker([zone.lat, zone.lng], {
        icon: L.divIcon({
          className: "leaflet-div-icon",
          html: markerHtml,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);

      marker.bindTooltip(
        `<div style="font-size:11px;"><strong>${zone.name}</strong><br/>${zone.pickupDesk}</div>`,
        { direction: "top", offset: [0, -18] }
      );

      marker.on("click", () => {
        onSelectZoneRef.current(isSelected ? "all" : zone.id);
      });
    }
  }, [items, matches, selectedZone]);

  // Smooth camera focus when zone selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedZone === "all") {
      fitAllZones();
    } else {
      const z = CAMPUS_ZONES[selectedZone];
      map.flyTo([z.lat, z.lng], 17, { duration: 0.45 });
    }
  }, [selectedZone]);

  return (
    <div className="relative w-full h-[290px] sm:h-[310px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-right Fit Campus control */}
      <button
        type="button"
        onClick={() => {
          onSelectZone("all");
          fitAllZones();
        }}
        className="absolute top-2.5 right-2.5 z-[400] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        title="Fit all 6 campus zones"
      >
        <RotateCcw className="w-3 h-3" />
        <span>Fit Campus</span>
      </button>

      {/* Bottom-left Legend Pill */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] flex items-center gap-3 text-[10px] text-slate-600 dark:text-slate-300 bg-white/92 dark:bg-slate-900/92 px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Active AI Match
        </span>
        <span className="font-mono">L = Lost · F = Found</span>
      </div>
    </div>
  );
}
