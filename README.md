# AmdavadGo — Ahmedabad BRTS Commute Planner

A mobile-first college project website answering: **“Which bus do I take, when should I leave, and will I make it?”**

> **Important disclaimer:** AmdavadGo includes **Ahmedabad BRTS (Janmarg) stations across the city** with **sample, simulated, and predicted timetable/crowd values**. It is **not** an official Ahmedabad BRTS / Janmarg website.

---

## Core rules

- **Risk label rule** (calculated strictly in deterministic code, never by AI):
  - **Safe:** `10 minutes or more` spare time
  - **Tight:** `0 to under 10 minutes` spare time
  - **Likely late:** `below 0 minutes` spare time
- **Left-Behind Forecast:** Calculated from anonymous rider boarding reports for the selected station and hour. Shows **“Not enough data”** when fewer than 3 reports exist.
- **Comfort Route:** Re-ranks options deterministically when riders toggle *Less walking*, *No stairs / ramp*, *AC only*, or *Less crowded*.
- **AI guardrails:** All AI calls run only on the Express backend using `GEMINI_API_KEY` from the environment. AI only parses natural-language requests, explains deterministic risk inputs, or drafts barrier reports from uploaded photos — it never invents bus times, fares, or risk labels. Every flow still works when `GEMINI_API_KEY` is unavailable.

---

## Pages

1. **Plan (Home + Results):** From, To, “Arrive by”, “Ask in your own words” (Deadline Guardian + optional Web Speech API voice input), comfort toggles, large **Leave by** result card, risk badge (color + icon + text), Left-Behind Forecast, **Explain my risk**, and interactive Leaflet map with OpenStreetMap attribution (beside results on desktop, stacked on mobile).
2. **Stations:** Upcoming sample departures, accessibility checklist, last-mile auto estimate, Left-Behind Forecast, and 1-tap anonymous crowd reporting.
3. **Card:** Simulated RFID card (`DEMO-0412`) with Tap In / Tap Out fare deduction, demo top-ups, and reset. No real card numbers or names are stored.
4. **Report:** Photo Barrier Report with required privacy confirmation (do not photograph faces), sample ramp photo generator, AI draft with editable manual fallback, and confirm-before-submit flow.
5. **Admin:** Password-protected editor for sample timetables (delay, AC, active) and service alerts. Keeps session tokens in memory only.

---

## Build stages & how to check each

### Stage 1 — Data model & sample route
- **Files:** `src/types/nextbus.ts`, `src/data/nextbusSeed.ts`, `src/server/store.ts`
- **Check:** Start the app (`npm run dev`) and inspect `GET /api/data` for the 8 stations, morning-to-evening sample timetable, alerts, and crowd reports.

### Stage 2 — Route, fare, risk & forecast engine
- **Files:** `src/utils/nextbusEngine.ts`, `src/utils/nextbusEngine.test.ts`
- **Check:** Run unit tests:
  ```bash
  npx tsx --test src/utils/nextbusEngine.test.ts
  ```
  Verifies `Safe` (`>=10`), `Tight` (`0–9`), `Likely late` (`<0`), fare tiers, Left-Behind `"Not enough data"` threshold, and comfort re-ranking.

### Stage 3 — Pages, map & languages (EN / HI / GU)
- **Files:** `src/App.tsx`, `src/utils/nextbusI18n.ts`, `src/components/nextbus/*`
- **Check:** Open `http://localhost:3000`, switch languages (`EN | हि | गु`), test `Plan`, `Stations` (compare `Nehrunagar` vs `Anjali` at 9:00), `Card` (Tap In → Tap Out), `Report`, and `Admin`.

### Stage 4 — Backend AI features & graceful fallbacks
- **Endpoints in `server.ts`:**
  - `POST /api/ai/deadline-guardian` — parses natural-language exam/deadline requests
  - `POST /api/ai/explain-risk` — explains a Tight/Likely late result + one alternative
  - `POST /api/ai/barrier-draft` — drafts a barrier report from an uploaded photo
- **Check:** With `GEMINI_API_KEY` unset, verify the app clearly states AI is unavailable and falls back cleanly to deterministic explanations and editable manual drafts.

### Stage 5 — Build, lint & end-to-end verification
- **Check:**
  ```bash
  npm run lint
  npm run build
  ```

---

## Environment variables (`.env`)

Copy `.env.example` to `.env`:
- `GEMINI_API_KEY` — Server-side Gemini API key (optional; app falls back gracefully if missing).
- `APP_URL` — Public URL of the app (optional).
- `ADMIN_PASSCODE` — Optional password for the Admin page. If omitted, the first visit to **Admin** lets you create an admin password stored as a salted `scrypt` hash in `.data/nextbus-admin.json`.
- `FIREBASE_PROJECT_ID` — Placeholder for connecting your own Firebase project.

---

## Firebase project (`amdavadgo-6355a`)

Your Firebase configuration is wired in `src/lib/firebase.ts` and Firestore sync lives in `src/lib/firestoreStore.ts` (collections: `trips`, `alerts`, `crowdReports`, `barrierReports`).

To complete setup in Firebase Console:
1. Open **Firestore Database** in project **`amdavadgo-6355a`** and create a database (if not created yet).
2. Review and publish the rules from `firestore.rules` (and adjust admin rules before sharing publicly).
3. Open the **Admin** tab in NextBus and click **Seed sample data to Firestore** to populate sample Route 1 records.

If Firestore is empty or blocked by rules, NextBus gracefully continues running with the Express sample store so you can test every feature immediately.

---

## Privacy

- Asks explicit confirmation before accessing **location** (`Near me` on map), **microphone** (voice input), or **camera/file upload** (barrier report).
- Asks riders **not to photograph faces or license plates**.
- Stores **no names**, **no user accounts**, and **no real RFID/bank card numbers**.
