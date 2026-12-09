# The Lost & Found Detective

An autonomous, multi-agent AI platform for educational institutions, public spaces, and large events that matches lost-item reports with found-item submissions using multimodal intelligence, spatiotemporal scoring, and automated ownership verification.

## Multi-Agent Pipeline

1. **VisionAgent (`src/agents/visionAgent.ts`)** — Analyzes photos and text descriptions via Google Gemini (`gemini-2.5-flash` via `@google/genai`, or local demo fallback) to extract category, colors, brand/model, material, unique identifying marks, and OCR text while automatically masking sensitive PII (`src/lib/piiMasker.ts`).
2. **MatcherAgent (`src/agents/matcherAgent.ts`)** — Cross-references opposite-type records (`lost` ↔ `found`) using weighted composite scoring:
   - **Visual & Semantic Similarity (45%)**
   - **Campus Zone Graph Proximity (30%)** (`src/lib/campusGraph.ts` + interactive Leaflet map)
   - **Timestamp Plausibility (25%)** (`found_time >= lost_time`)
3. **VerifierAgent (`src/agents/verifierAgent.ts`)** — Reads non-public `privateProofDetail` fields on Found items, generates 2–3 targeted anti-fraud challenge questions, and evaluates claimant responses.
4. **CoordinatorAgent (`src/agents/coordinatorAgent.ts`)** — Triggers real-time alerts when matches exceed 75% confidence, issues a QR + 6-digit PIN **Recovery Handoff Pass** at the designated campus security desk/smart locker, and tracks `Reported` → `Matched` → `Verifying` → `Verified` → `Recovered`.
5. **Detective AI Assistant (`src/agents/assistantAgent.ts`)** — Floating concierge widget that searches live campus cases, explains match scores, lists pickup desks, and opens verification or intake workflows.

## Getting Started Locally

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure Google Gemini API key (works out-of-the-box in Demo Mode without a key)
cp .env.example .env.local

# 3. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying to Netlify

This project includes [`netlify.toml`](netlify.toml) pre-configured for **Next.js 15 App Router** (`@netlify/plugin-nextjs`, Node 20+) and serverless-safe storage (`os.tmpdir()` when `NETLIFY` is set):

1. Push the latest changes to GitHub (`git push origin main`).
2. In **Netlify**, click **Add new site → Import an existing project**, and connect your GitHub repository (`ssanjaykumar3608-bit/LastFound`).
3. Netlify automatically detects `netlify.toml` (`Build command: npm run build`, `Publish directory: .next`).
4. *(Optional)* In **Site configuration → Environment variables**, add `GEMINI_API_KEY` (and `GEMINI_MODEL=gemini-2.5-flash`) if you want live Gemini reasoning instead of Demo AI Mode.
5. Click **Deploy site**.
