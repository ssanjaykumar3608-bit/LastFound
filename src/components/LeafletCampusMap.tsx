"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Layers, LocateFixed, RotateCcw } from "lucide-react";
import { CAMPUS_ZONES, CAMPUS_ZONE_LIST } from "@/lib/campusGraph";
import { CampusZoneId, MatchRecord, PublicLostFoundItem } from "@/lib/types";

export type MapBasemapStyle = "voyager" | "street" | "satellite";

interface LeafletCampusMapProps {
  items: PublicLostFoundItem[];
  matches: MatchRecord[];
  selectedZone: CampusZoneId | "all";
  onSelectZone: (zone: CampusZoneId | "all") => void;
  onInspectItem?: (item: PublicLostFoundItem) => void;
  onOpenVerify?: (match: MatchRecord) => void;
}

const BASEMAPS: Record<
  MapBasemapStyle,
  { label: string; url: string; attribution: string }
> = {
  voyager: {
    label: "Clean",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
  },
  street: {
    label: "Street",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};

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

/** Deterministic coordinate offset around a zone center so item pins don't stack */
function getItemCoordinates(
  item: PublicLostFoundItem,
  indexInZone: number,
  totalInZone: number
): [number, number] {
  const zone = CAMPUS_ZONES[item.zoneId];
  const angle =
    (indexInZone / Math.max(1, totalInZone)) * Math.PI * 2 +
    (item.type === "lost" ? 0.4 : 1.9);
  const radius = 0.00052;
  return [
    zone.lat + Math.sin(angle) * radius * 0.72,
    zone.lng + Math.cos(angle) * radius,
  ];
}

export default function LeafletCampusMap({
  items,
  matches,
  selectedZone,
  onSelectZone,
  onInspectItem,
  onOpenVerify,
}: LeafletCampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  const [basemap, setBasemap] = useState<MapBasemapStyle>("voyager");
  const [showItemPins, setShowItemPins] = useState(true);
  const [showMatchLinks, setShowMatchLinks] = useState(true);

  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;
  const onInspectItemRef = useRef(onInspectItem);
  onInspectItemRef.current = onInspectItem;
  const onOpenVerifyRef = useRef(onOpenVerify);
  onOpenVerifyRef.current = onOpenVerify;

  const fitAllZones = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      CAMPUS_ZONE_LIST.map((z) => [z.lat, z.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
  };

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map) return;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const latlng: [number, number] = [
            pos.coords.latitude,
            pos.coords.longitude,
          ];
          if (userMarkerRef.current) userMarkerRef.current.remove();
          userMarkerRef.current = L.circleMarker(latlng, {
            radius: 7,
            color: "#ffffff",
            weight: 2.5,
            fillColor: "#2563eb",
            fillOpacity: 1,
          })
            .bindTooltip("Your Current Location")
            .addTo(map);
          map.flyTo(latlng, 16, { duration: 0.6 });
        },
        () => {
          fitAllZones();
        },
        { timeout: 4000 }
      );
    } else {
      fitAllZones();
    }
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

    const initialTile = L.tileLayer(BASEMAPS.voyager.url, {
      attribution: BASEMAPS.voyager.attribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = initialTile;
    layerGroupRef.current = group;

    const bounds = L.latLngBounds(
      CAMPUS_ZONE_LIST.map((z) => [z.lat, z.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Swap basemap tiles cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const cfg = BASEMAPS[basemap];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [basemap]);

  // Re-render zones, walking paths, item pins, and AI match connection arcs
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
          weight: isHighlighted ? 3.5 : 1.8,
          opacity: isHighlighted ? 0.85 : 0.4,
          dashArray: isHighlighted ? undefined : "5 6",
        }
      ).addTo(group);

      const t = edge.t ?? 0.5;
      const midLat = a.lat + (b.lat - a.lat) * t;
      const midLng = a.lng + (b.lng - a.lng) * t;

      const pillHtml = `<div style="
        display:inline-flex;
        align-items:center;
        justify-content:center;
        padding:1px 6px;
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

    // Track computed item pin coordinates so Match Links can connect them accurately
    const itemCoordMap = new Map<string, [number, number]>();

    // 2. Campus zone footprints + interactive zone pin cards + item pins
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

      // Zone footprint circle
      L.circle([zone.lat, zone.lng], {
        radius: 75,
        color: zone.color,
        weight: isSelected ? 2.5 : 1.2,
        opacity: isSelected ? 0.8 : 0.35,
        fillColor: zone.color,
        fillOpacity: isSelected ? 0.2 : 0.1,
      }).addTo(group);

      // Compute item pin coords + optionally draw individual item pins
      zoneItems.forEach((item, idx) => {
        const coords = getItemCoordinates(item, idx, zoneItems.length);
        itemCoordMap.set(item.id, coords);

        if (showItemPins && (selectedZone === "all" || isSelected)) {
          const isLost = item.type === "lost";
          const pinHtml = `<button type="button" style="
            transform:translate(-50%,-50%);
            display:inline-flex;
            align-items:center;
            gap:4px;
            padding:2px 6px;
            border-radius:9999px;
            border:2px solid #ffffff;
            background:${isLost ? "#e11d48" : "#059669"};
            color:#ffffff;
            font-family:ui-monospace,SFMono-Regular,monospace;
            font-size:9.5px;
            font-weight:700;
            box-shadow:0 2px 6px rgba(15,23,42,0.28);
            cursor:pointer;
            white-space:nowrap;
          ">
            <span>${isLost ? "L" : "F"}</span>
            <span>#${item.caseCode}</span>
          </button>`;

          const itemMarker = L.marker(coords, {
            icon: L.divIcon({
              className: "leaflet-div-icon",
              html: pinHtml,
              iconSize: [0, 0],
              iconAnchor: [0, 0],
            }),
            zIndexOffset: 300,
          }).addTo(group);

          itemMarker.bindTooltip(
            `<div style="font-size:11px;"><strong>#${item.caseCode} (${item.type.toUpperCase()})</strong><br/>${item.title}<br/><span style="color:#64748b;">Click to inspect case</span></div>`,
            { direction: "top", offset: [0, -10] }
          );

          itemMarker.on("click", () => {
            onInspectItemRef.current?.(item);
          });
        }
      });

      // Zone Header Marker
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
        zIndexOffset: isSelected ? 450 : 200,
      }).addTo(group);

      marker.bindTooltip(
        `<div style="font-size:11px;"><strong>${zone.name}</strong><br/>${zone.pickupDesk}</div>`,
        { direction: "top", offset: [0, -18] }
      );

      marker.on("click", () => {
        onSelectZoneRef.current(isSelected ? "all" : zone.id);
      });
    }

    // 3. AI Match Connection Arcs linking matched Lost <-> Found items
    if (showMatchLinks) {
      for (const match of matches) {
        if (match.compositeScore < 75) continue;
        const cLost = itemCoordMap.get(match.lostItemId);
        const cFound = itemCoordMap.get(match.foundItemId);
        if (!cLost || !cFound) continue;

        L.polyline([cLost, cFound], {
          color: "#10b981",
          weight: 2.5,
          opacity: 0.85,
        }).addTo(group);

        const midLat = (cLost[0] + cFound[0]) / 2;
        const midLng = (cLost[1] + cFound[1]) / 2;

        const badgeHtml = `<button type="button" style="
          transform:translate(-50%,-50%);
          padding:2px 7px;
          border-radius:9999px;
          border:2px solid #ffffff;
          background:#059669;
          color:#ffffff;
          font-family:ui-monospace,SFMono-Regular,monospace;
          font-size:9.5px;
          font-weight:700;
          box-shadow:0 2px 6px rgba(5,150,105,0.35);
          cursor:pointer;
          white-space:nowrap;
        ">${match.compositeScore}% Match</button>`;

        const matchBadge = L.marker([midLat, midLng], {
          icon: L.divIcon({
            className: "leaflet-div-icon",
            html: badgeHtml,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: 500,
        }).addTo(group);

        matchBadge.on("click", () => {
          onOpenVerifyRef.current?.(match);
        });
      }
    }
  }, [items, matches, selectedZone, showItemPins, showMatchLinks]);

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
    <div className="relative w-full h-[310px] sm:h-[340px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Right Basemap Switcher & Camera Controls */}
      <div className="absolute top-2.5 right-2.5 z-[400] flex flex-wrap items-center justify-end gap-1.5">
        <div className="inline-flex rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 p-0.5 shadow-sm">
          {(Object.keys(BASEMAPS) as MapBasemapStyle[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBasemap(key)}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                basemap === key
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {BASEMAPS[key].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleLocateMe}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800"
          title="Locate my position"
        >
          <LocateFixed className="w-3 h-3 text-blue-600 dark:text-blue-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectZone("all");
            fitAllZones();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800"
          title="Fit all 6 campus zones"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Fit</span>
        </button>
      </div>

      {/* Bottom-Left Layer Toggles & Legend */}
      <div className="absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowItemPins((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold border shadow-sm transition-colors ${
            showItemPins
              ? "bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-500"
              : "bg-white/92 dark:bg-slate-900/92 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
          }`}
        >
          <Layers className="w-3 h-3" />
          <span>Item Pins</span>
        </button>

        <button
          type="button"
          onClick={() => setShowMatchLinks((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold border shadow-sm transition-colors ${
            showMatchLinks
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-white/92 dark:bg-slate-900/92 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
          }`}
        >
          <span>Match Links</span>
        </button>

        <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-600 dark:text-slate-300 bg-white/92 dark:bg-slate-900/92 px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-slate-800 shadow-sm font-mono">
          <span className="text-rose-600 dark:text-rose-400 font-bold">
            L=Lost
          </span>
          <span>·</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
            F=Found
          </span>
        </div>
      </div>
    </div>
  );
}
