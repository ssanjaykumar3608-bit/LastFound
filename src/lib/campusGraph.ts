import { CampusZoneId } from "./types";

export interface CampusZoneNode {
  id: CampusZoneId;
  name: string;
  shortName: string;
  description: string;
  pickupDesk: string;
  deskHours: string;
  /** Percentage coordinates (0-100) for fallback layout */
  mapX: number;
  mapY: number;
  /** Geographic coordinates for interactive Leaflet map */
  lat: number;
  lng: number;
  color: string;
  neighbors: Partial<Record<CampusZoneId, number>>; // distance in walking minutes (1-15)
}

export const CAMPUS_ZONES: Record<CampusZoneId, CampusZoneNode> = {
  "main-library": {
    id: "main-library",
    name: "Main Library",
    shortName: "Library",
    description: "4-floor quiet study stacks, media lab & east atrium",
    pickupDesk: "Main Library Security & Info Desk (Ground Atrium)",
    deskHours: "07:00 – 23:00 Daily",
    mapX: 25,
    mapY: 28,
    lat: 37.4272,
    lng: -122.167,
    color: "#3b82f6",
    neighbors: {
      "library-cafe": 1,
      "science-block": 4,
      "student-union": 5,
      cafeteria: 6,
      "sports-complex": 10,
    },
  },
  "library-cafe": {
    id: "library-cafe",
    name: "Library Café",
    shortName: "Lib Café",
    description: "Espresso bar & collaborative booths adjacent to Main Library",
    pickupDesk: "Main Library Security Desk / Smart Locker Bank A",
    deskHours: "07:00 – 23:00 Daily",
    mapX: 38,
    mapY: 23,
    lat: 37.4277,
    lng: -122.1661,
    color: "#06b6d4",
    neighbors: {
      "main-library": 1,
      "science-block": 3,
      "student-union": 4,
      cafeteria: 5,
      "sports-complex": 9,
    },
  },
  "science-block": {
    id: "science-block",
    name: "Science Block",
    shortName: "Science",
    description: "Chemistry labs, Lecture Halls A–D & Innovation Annex",
    pickupDesk: "Science Block Reception & Smart Locker Bank B",
    deskHours: "07:30 – 21:30 Mon–Sat",
    mapX: 74,
    mapY: 26,
    lat: 37.4285,
    lng: -122.1722,
    color: "#8b5cf6",
    neighbors: {
      "library-cafe": 3,
      "main-library": 4,
      "student-union": 5,
      cafeteria: 4,
      "sports-complex": 8,
    },
  },
  "student-union": {
    id: "student-union",
    name: "Student Union",
    shortName: "Union",
    description: "Clubs hub, auditorium, print shop & central quad lounge",
    pickupDesk: "Central Campus Safety Hub (Student Union Suite 104)",
    deskHours: "24/7 Campus Dispatch",
    mapX: 48,
    mapY: 54,
    lat: 37.4243,
    lng: -122.1704,
    color: "#f59e0b",
    neighbors: {
      cafeteria: 2,
      "library-cafe": 4,
      "main-library": 5,
      "science-block": 5,
      "sports-complex": 6,
    },
  },
  cafeteria: {
    id: "cafeteria",
    name: "Cafeteria",
    shortName: "Cafeteria",
    description: "North dining hall, outdoor patio & courtyard seating",
    pickupDesk: "Student Union Safety Hub / Dining Hall Locker C",
    deskHours: "07:00 – 22:00 Daily",
    mapX: 73,
    mapY: 64,
    lat: 37.4248,
    lng: -122.1678,
    color: "#10b981",
    neighbors: {
      "student-union": 2,
      "science-block": 4,
      "library-cafe": 5,
      "main-library": 6,
      "sports-complex": 7,
    },
  },
  "sports-complex": {
    id: "sports-complex",
    name: "Sports Complex",
    shortName: "Sports",
    description: "Olympic pool, indoor courts, fitness center & stadium track",
    pickupDesk: "Athletics & Recreation Front Desk (Check-In Gate)",
    deskHours: "06:00 – 22:30 Daily",
    mapX: 24,
    mapY: 75,
    lat: 37.4314,
    lng: -122.162,
    color: "#ef4444",
    neighbors: {
      "student-union": 6,
      cafeteria: 7,
      "science-block": 8,
      "library-cafe": 9,
      "main-library": 10,
    },
  },
};

export const CAMPUS_ZONE_LIST = Object.values(CAMPUS_ZONES);

/**
 * Computes location proximity score (0-100) using the campus zone graph.
 * Same zone = 98, adjacent 1-2 min walk = 88-92, 3-5 min = 68-80, farther = lower.
 */
export function computeCampusLocationScore(
  zoneA: CampusZoneId,
  zoneB: CampusZoneId
): { score: number; walkMinutes: number; explanation: string } {
  if (zoneA === zoneB) {
    return {
      score: 98,
      walkMinutes: 0,
      explanation: `Exact zone match (${CAMPUS_ZONES[zoneA].name})`,
    };
  }
  const walkMinutes = CAMPUS_ZONES[zoneA].neighbors[zoneB] ?? 12;
  const score = Math.max(15, Math.round(98 - walkMinutes * 7.2));
  const explanation =
    walkMinutes <= 3
      ? `Directly adjacent zones (${walkMinutes} min walk via campus path)`
      : `Campus graph distance: ${walkMinutes} min walk between ${CAMPUS_ZONES[zoneA].shortName} and ${CAMPUS_ZONES[zoneB].shortName}`;

  return { score, walkMinutes, explanation };
}
