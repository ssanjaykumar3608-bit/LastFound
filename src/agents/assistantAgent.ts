import { CAMPUS_ZONES, CAMPUS_ZONE_LIST } from "@/lib/campusGraph";
import {
  CampusZoneId,
  DashboardMetrics,
  MatchRecord,
  PublicLostFoundItem,
} from "@/lib/types";
import { getGeminiClient, getGeminiModelName } from "./geminiClient";

export type AssistantAction =
  | { type: "open_intake_lost"; label: string }
  | { type: "open_intake_found"; label: string }
  | { type: "open_verify"; label: string; matchId: string }
  | { type: "inspect_item"; label: string; itemId: string }
  | { type: "filter_zone"; label: string; zoneId: CampusZoneId | "all" }
  | { type: "open_console"; label: string };

export interface AssistantChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantReply {
  reply: string;
  actions: AssistantAction[];
  usedLiveGemini: boolean;
}

function findMatchingItems(
  query: string,
  items: PublicLostFoundItem[]
): PublicLostFoundItem[] {
  const lower = query.toLowerCase();

  // Direct case code reference like LF-101 or FD-202
  const codeMatch = lower.match(/\b(lf|fd)[-\s]?(\d{3})\b/i);
  if (codeMatch) {
    const normalized = `${codeMatch[1].toUpperCase()}-${codeMatch[2]}`;
    const exact = items.filter((i) => i.caseCode.toUpperCase() === normalized);
    if (exact.length > 0) return exact;
  }

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const stop = new Set([
    "the",
    "and",
    "for",
    "did",
    "anyone",
    "find",
    "found",
    "lost",
    "have",
    "you",
    "can",
    "help",
    "where",
    "what",
    "check",
    "status",
    "item",
    "items",
    "near",
    "with",
    "show",
    "there",
    "any",
  ]);
  const keywords = tokens.filter((t) => !stop.has(t));
  if (keywords.length === 0) return [];

  const scored = items
    .map((item) => {
      const hay = [
        item.caseCode,
        item.title,
        item.description,
        item.attributes.category,
        item.attributes.primaryColor,
        item.attributes.brandModel,
        item.attributes.material,
        ...item.attributes.uniqueMarks,
        ...item.attributes.keywords,
        CAMPUS_ZONES[item.zoneId].name,
      ]
        .join(" ")
        .toLowerCase();

      let hits = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) hits += 1;
      }
      return { item, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored.slice(0, 4).map((s) => s.item);
}

function findMentionedZones(query: string): CampusZoneId[] {
  const lower = query.toLowerCase();
  const matched: CampusZoneId[] = [];
  for (const z of CAMPUS_ZONE_LIST) {
    if (
      lower.includes(z.name.toLowerCase()) ||
      lower.includes(z.shortName.toLowerCase()) ||
      (z.id === "library-cafe" &&
        (lower.includes("cafe") || lower.includes("café") || lower.includes("espresso"))) ||
      (z.id === "main-library" && lower.includes("library")) ||
      (z.id === "science-block" && lower.includes("science")) ||
      (z.id === "student-union" && lower.includes("union")) ||
      (z.id === "sports-complex" && lower.includes("sports"))
    ) {
      matched.push(z.id);
    }
  }
  return Array.from(new Set(matched));
}

function localAssistantFallback(
  message: string,
  items: PublicLostFoundItem[],
  matches: MatchRecord[],
  metrics: DashboardMetrics
): AssistantReply {
  const lower = message.toLowerCase().trim();
  const actions: AssistantAction[] = [];

  // 1. Direct item or case code matches
  const matchedItems = findMatchingItems(message, items);
  if (matchedItems.length > 0) {
    const lines: string[] = [];
    for (const item of matchedItems) {
      const zone = CAMPUS_ZONES[item.zoneId];
      const linkedMatch = matches.find(
        (m) => m.lostItemId === item.id || m.foundItemId === item.id
      );

      lines.push(
        `• **#${item.caseCode} (${item.type.toUpperCase()})** — ${item.title} · *${zone.name}* · Status: **${item.status}**` +
          (linkedMatch ? ` (${linkedMatch.compositeScore}% AI Match)` : "")
      );

      actions.push({
        type: "inspect_item",
        label: `Inspect #${item.caseCode}`,
        itemId: item.id,
      });

      if (
        linkedMatch &&
        !actions.some(
          (a) => a.type === "open_verify" && a.matchId === linkedMatch.id
        )
      ) {
        actions.push({
          type: "open_verify",
          label: `Verify #${item.caseCode} (${linkedMatch.compositeScore}%)`,
          matchId: linkedMatch.id,
        });
      }
    }

    return {
      reply: `I scanned all ${items.length} active campus cases and found ${matchedItems.length} relevant record${matchedItems.length > 1 ? "s" : ""}:\n\n${lines.join("\n")}`,
      actions: actions.slice(0, 4),
      usedLiveGemini: false,
    };
  }

  // 2. Zone & security desk queries
  const mentionedZones = findMentionedZones(message);
  if (
    mentionedZones.length > 0 ||
    /\b(desk|locker|pickup|hours|where|zone|map|security)\b/.test(lower)
  ) {
    if (mentionedZones.length > 0) {
      const z = CAMPUS_ZONES[mentionedZones[0]];
      const zoneItems = items.filter((i) => i.zoneId === z.id);
      actions.push({
        type: "filter_zone",
        label: `Filter ${z.shortName} on Map (${zoneItems.length})`,
        zoneId: z.id,
      });
      return {
        reply: `**${z.name}** currently has **${zoneItems.length}** logged case${zoneItems.length === 1 ? "" : "s"}.\n\n• **Handoff Desk:** ${z.pickupDesk}\n• **Hours:** ${z.deskHours}\n• **Area:** ${z.description}`,
        actions,
        usedLiveGemini: false,
      };
    }

    const deskLines = CAMPUS_ZONE_LIST.map(
      (z) => `• **${z.name}:** ${z.pickupDesk} (*${z.deskHours}*)`
    ).join("\n");
    return {
      reply: `Here are all **6 campus security pickup desks & smart lockers**:\n\n${deskLines}`,
      actions: [{ type: "filter_zone", label: "Show All Zones", zoneId: "all" }],
      usedLiveGemini: false,
    };
  }

  // 3. Lost / Found reporting intent
  if (/\b(lost|missing|dropped|misplaced|can't find|cant find)\b/.test(lower)) {
    return {
      reply:
        "I can help you file a Lost Item report right away! Upload a photo (or describe the item) and **VisionAgent** will auto-fill attributes and **MatcherAgent** will scan all Found reports across the 6 campus zones.",
      actions: [
        { type: "open_intake_lost", label: "Report Lost Item" },
        { type: "open_console", label: "Watch 4-Agent Console" },
      ],
      usedLiveGemini: false,
    };
  }

  if (/\b(found|turned in|picked up)\b/.test(lower)) {
    return {
      reply:
        "Thank you for turning in a found item! Use the Found Item intake form—be sure to add a **Private Proof Detail** (hidden from public view) so **VerifierAgent** can block fraudulent claims.",
      actions: [{ type: "open_intake_found", label: "Log Found Item" }],
      usedLiveGemini: false,
    };
  }

  // 4. Verification, agents, or scoring explanation
  if (/\b(verify|verification|pin|qr|agent|score|how|work|fraud|pii)\b/.test(lower)) {
    const topMatch = matches[0];
    const reply =
      "**How The Lost & Found Detective Works:**\n\n" +
      "1. **VisionAgent** extracts category, colors, brand, unique marks, and masks sensitive PII (like student IDs) from public views.\n" +
      "2. **MatcherAgent** computes a weighted score: **Visual/Semantic (45%) + Campus Zone Proximity (30%) + Time Plausibility (25%)**.\n" +
      "3. **VerifierAgent** generates 2–3 hidden-proof challenge questions before releasing anything.\n" +
      "4. **CoordinatorAgent** issues a QR + 6-digit PIN **Recovery Handoff Pass** once verified.";

    if (topMatch) {
      actions.push({
        type: "open_verify",
        label: `Try Verification (${topMatch.compositeScore}% Match)`,
        matchId: topMatch.id,
      });
    }
    actions.push({ type: "open_console", label: "Open Agent Console" });
    return { reply, actions, usedLiveGemini: false };
  }

  // 5. General summary / fallback
  const topMatchesText = matches
    .slice(0, 3)
    .map((m) => {
      const l = items.find((i) => i.id === m.lostItemId);
      const f = items.find((i) => i.id === m.foundItemId);
      return `• **#${l?.caseCode ?? "?"} ↔ #${f?.caseCode ?? "?"}** (${m.compositeScore}% match) — ${l?.title ?? "Item"}`;
    })
    .join("\n");

  return {
    reply:
      `Currently tracking **${metrics.activeLostReports} active lost** and **${metrics.foundItemsLogged} found** items with **${metrics.aiMatchesMade} AI matches**:\n\n` +
      (topMatchesText || "No matches yet.") +
      `\n\nAsk me about any item (e.g., *"blue headphones"*, *"wallet"*, *"Hydro Flask"*), a case ID like **#LF-102**, or campus pickup desks.`,
    actions: [
      ...(matches[0]
        ? [
            {
              type: "open_verify" as const,
              label: `Verify Top Match (${matches[0].compositeScore}%)`,
              matchId: matches[0].id,
            },
          ]
        : []),
      { type: "open_intake_lost", label: "I Lost Something" },
      { type: "open_intake_found", label: "I Found Something" },
    ],
    usedLiveGemini: false,
  };
}

export async function runDetectiveAssistant(params: {
  message: string;
  history: AssistantChatTurn[];
  items: PublicLostFoundItem[];
  matches: MatchRecord[];
  metrics: DashboardMetrics;
}): Promise<AssistantReply> {
  const client = getGeminiClient();
  if (client) {
    try {
      const compactItems = params.items.slice(0, 20).map((i) => ({
        id: i.id,
        caseCode: i.caseCode,
        type: i.type,
        title: i.title,
        zone: CAMPUS_ZONES[i.zoneId].name,
        zoneId: i.zoneId,
        status: i.status,
        marks: i.attributes.uniqueMarks,
        ocrMasked: i.attributes.ocrMasked,
      }));

      const compactMatches = params.matches.slice(0, 12).map((m) => ({
        id: m.id,
        lostItemId: m.lostItemId,
        foundItemId: m.foundItemId,
        compositeScore: m.compositeScore,
        status: m.status,
      }));

      const zonesSummary = CAMPUS_ZONE_LIST.map((z) => ({
        id: z.id,
        name: z.name,
        pickupDesk: z.pickupDesk,
        deskHours: z.deskHours,
      }));

      const prompt = `You are the "Detective AI Concierge" inside "The Lost & Found Detective" campus web app.
Answer the user's question concisely and helpfully using ONLY the live campus database below. Never invent items or reveal hidden private proof details.

Live Metrics: ${JSON.stringify(params.metrics)}
Campus Zones & Desks: ${JSON.stringify(zonesSummary)}
Public Items: ${JSON.stringify(compactItems)}
Active AI Matches: ${JSON.stringify(compactMatches)}

Recent Conversation:
${params.history
  .slice(-6)
  .map((h) => `${h.role.toUpperCase()}: ${h.content}`)
  .join("\n")}

USER: ${params.message}

Return ONLY valid JSON:
{
  "reply": "Clear concise markdown response with bullet points when listing items or desks",
  "actions": [
    // 0 to 3 relevant UI actions from:
    // { "type": "inspect_item", "label": "Inspect #LF-101", "itemId": "..." }
    // { "type": "open_verify", "label": "Verify Match (93%)", "matchId": "..." }
    // { "type": "filter_zone", "label": "Filter Main Library", "zoneId": "main-library" }
    // { "type": "open_intake_lost", "label": "Report Lost Item" }
    // { "type": "open_intake_found", "label": "Log Found Item" }
    // { "type": "open_console", "label": "Open Agent Console" }
  ]
}`;

      const res = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: prompt,
        config: { responseMimeType: "application/json", temperature: 0.3 },
      });

      const parsed = JSON.parse(res.text?.trim() || "{}");
      if (typeof parsed.reply === "string" && parsed.reply.trim()) {
        const safeActions: AssistantAction[] = Array.isArray(parsed.actions)
          ? parsed.actions.slice(0, 4)
          : [];
        return {
          reply: parsed.reply.trim(),
          actions: safeActions,
          usedLiveGemini: true,
        };
      }
    } catch (err) {
      console.warn("AssistantAgent Gemini fallback:", err);
    }
  }

  return localAssistantFallback(
    params.message,
    params.items,
    params.matches,
    params.metrics
  );
}
