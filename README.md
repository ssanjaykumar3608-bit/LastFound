# The Lost & Found Detective

An autonomous, multi-agent AI platform for educational institutions, public spaces, and large events that matches lost-item reports with found-item submissions using multimodal intelligence, spatiotemporal scoring, and automated ownership verification.

## Multi-Agent Pipeline

1. **VisionAgent (`src/agents/visionAgent.ts`)** — Analyzes photos and text descriptions via Google Gemini (`gemini-2.5-flash` via `@google/genai`, or local demo fallback) to extract category, colors, brand/model, material, unique identifying marks, and OCR text while automatically masking sensitive PII (`src/lib/piiMasker.ts`).
2. **MatcherAgent (`src/agents/matcherAgent.ts`)** — Cross-references opposite-type records (`lost` ↔ `found`) using weighted composite scoring:
   - **Visual & Semantic Similarity (45%)**
   - **Campus Zone Graph Proximity (30%)** (`src/lib/campusGraph.ts`)
   - **Timestamp Plausibility (25%)** (`found_time >= lost_time`)
3. **VerifierAgent (`src/agents/verifierAgent.ts`)** — Reads non-public `privateProofDetail` fields on Found items, generates 2–3 targeted anti-fraud challenge questions, and evaluates claimant responses.
4. **CoordinatorAgent (`src/agents/coordinatorAgent.ts`)** — Triggers real-time alerts when matches exceed 75% confidence, issues a QR + 6-digit PIN **Recovery Handoff Pass** at the designated campus security desk/smart locker, and tracks `Reported` → `Matched` → `Verifying` → `Verified` → `Recovered`.

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure Google Gemini API key (works out-of-the-box in Demo Mode without a key)
cp .env.example .env.local

# 3. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to explore the 8 pre-seeded campus cases, interactive Campus Zone Map, Smart Intake AI Auto-Fill, Live Agent Detective Console, and Ownership Verification flow.
