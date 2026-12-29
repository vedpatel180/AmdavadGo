import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { SAMPLE_ROUTE_NAME, STATION_MAP, STATIONS } from './src/data/nextbusSeed';
import {
  addAlert,
  addBarrierReport,
  addCrowdReport,
  claimAdminPassword,
  createAdminSession,
  deleteAlert,
  getAdminAuthStatus,
  loadStore,
  revokeAdminSession,
  updateTrip,
  verifyAdminPassword,
  verifyAdminSession,
} from './src/server/store';
import { planNextBusOptions } from './src/utils/nextbusEngine';
import { computeLiveBusPositions } from './src/utils/busGps';
import {
  DEFAULT_REWARD_CONFIG,
  calculateTripEmissions,
  isValidTicketCode,
} from './src/utils/ecoEngine';
import type { FeedbackEntry, RewardConfig } from './src/types/features';
import type { BarrierReport, ComfortPreferences, CrowdReportType, Lang } from './src/types/nextbus';

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-helium';
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_LEN = 6 * 1024 * 1024; // ~4.5 MB decoded

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseJsonSafe(raw: string | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(msg)) {
    return { status: 400, message: 'Gemini API key is invalid. Check Settings > Secrets.' };
  }
  if (/PERMISSION_DENIED|403/i.test(msg)) {
    return { status: 403, message: 'Gemini API permission denied. Check Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return { status: 429, message: 'AI rate limit reached. Try again in a moment.' };
  }
  return { status: 502, message: 'AI service is temporarily unavailable. Core trip planning still works.' };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!verifyAdminSession(req.headers.authorization)) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  next();
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---- Health & Configuration ----
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'AmdavadGo API',
      route: SAMPLE_ROUTE_NAME,
      databaseMode: 'firebase-client',
      firebaseProjectId: 'amdavadgo-6355a',
      aiConfigured: Boolean(getGeminiClient()),
      adminAuth: getAdminAuthStatus(),
    });
  });

  // ---- Core Public Data Endpoints ----
  app.get('/api/data', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      stations: STATIONS,
      ...store,
    });
  });

  app.post('/api/plan', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      fromStopId: string;
      toStopId: string;
      arriveByTime: string;
      comfort: Partial<ComfortPreferences>;
    }>;
    const fromStopId = String(body.fromStopId || '').trim();
    const toStopId = String(body.toStopId || '').trim();
    const arriveByTime = String(body.arriveByTime || '').trim();

    if (!STATION_MAP[fromStopId] || !STATION_MAP[toStopId] || fromStopId === toStopId) {
      res.status(400).json({ error: 'Select two different stations along BRTS Route 1.' });
      return;
    }
    if (!/^\d{1,2}:\d{2}$/.test(arriveByTime)) {
      res.status(400).json({ error: 'Provide Arrive by time in HH:MM format.' });
      return;
    }

    const store = loadStore();
    const options = planNextBusOptions({
      fromStopId,
      toStopId,
      arriveByTime,
      timetable: store.timetable,
      crowdReports: store.crowdReports,
      comfort: {
        lessWalking: Boolean(body.comfort?.lessWalking),
        noStairs: Boolean(body.comfort?.noStairs),
        preferAC: Boolean(body.comfort?.preferAC),
        preferSeats: Boolean(body.comfort?.preferSeats),
      },
    });
    res.json({ options, alerts: store.alerts });
  });

  // ---- Real-Time Live Bus GPS Feed (server-authoritative SSE + snapshot) ----
  const gpsClients = new Set<Response>();
  let gpsInterval: ReturnType<typeof setInterval> | null = null;

  const buildGpsPayload = () => {
    const store = loadStore();
    const now = Date.now();
    return {
      buses: computeLiveBusPositions(store.timetable, now),
      updatedAt: new Date(now).toISOString(),
      mode: 'simulated_gps',
    };
  };

  const stopGpsTickerIfIdle = () => {
    if (gpsClients.size === 0 && gpsInterval) {
      clearInterval(gpsInterval);
      gpsInterval = null;
    }
  };

  app.get('/api/buses/live', (_req: Request, res: Response) => {
    res.json(buildGpsPayload());
  });

  app.get('/api/buses/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    // Send initial snapshot immediately
    res.write(`event: gps\ndata: ${JSON.stringify(buildGpsPayload())}\n\n`);
    gpsClients.add(res);

    if (!gpsInterval) {
      gpsInterval = setInterval(() => {
        if (gpsClients.size === 0) {
          stopGpsTickerIfIdle();
          return;
        }
        const chunk = `event: gps\ndata: ${JSON.stringify(buildGpsPayload())}\n\n`;
        for (const client of gpsClients) {
          try {
            client.write(chunk);
          } catch {
            gpsClients.delete(client);
          }
        }
      }, 2000);
    }

    req.on('close', () => {
      gpsClients.delete(res);
      stopGpsTickerIfIdle();
    });
  });

  // ---- Anonymous Crowd Reports (powers Left-Behind Forecast) ----
  app.post('/api/crowd-reports', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      stationId: string;
      hourOfDay: number;
      outcome: CrowdReportType;
    }>;
    const stationId = String(body.stationId || '').trim();
    const hourOfDay = Number(body.hourOfDay);
    const outcome = body.outcome;

    if (!STATION_MAP[stationId]) {
      res.status(400).json({ error: 'Invalid station.' });
      return;
    }
    if (!Number.isInteger(hourOfDay) || hourOfDay < 0 || hourOfDay > 23) {
      res.status(400).json({ error: 'Invalid hour of day.' });
      return;
    }
    if (outcome !== 'easy' && outcome !== 'standing' && outcome !== 'left_behind') {
      res.status(400).json({ error: 'Invalid crowd report outcome.' });
      return;
    }

    const { store, report } = addCrowdReport({ stationId, hourOfDay, outcome });
    res.status(201).json({ report, crowdReports: store.crowdReports });
  });

  // ---- Anonymous Barrier Reports (submitted only after rider confirms!) ----
  app.post('/api/barrier-reports', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      stationId: string;
      category: BarrierReport['category'];
      severity: BarrierReport['severity'];
      title: string;
      description: string;
      suggestedAction: string;
      hasPhoto: boolean;
      photoDataUrl?: string;
    }>;

    const stationId = String(body.stationId || '').trim();
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const suggestedAction = String(body.suggestedAction || '').trim();

    if (!STATION_MAP[stationId]) {
      res.status(400).json({ error: 'Select a valid station.' });
      return;
    }
    if (!title || title.length > 140) {
      res.status(400).json({ error: 'Provide a short report title (max 140 chars).' });
      return;
    }
    if (!description || description.length > 600) {
      res.status(400).json({ error: 'Provide a clear description (max 600 chars).' });
      return;
    }

    const allowedCats = new Set(['broken_ramp', 'blocked_path', 'missing_sign', 'lighting', 'elevator_out', 'other']);
    const allowedSev = new Set(['low', 'medium', 'high']);
    const category = (allowedCats.has(String(body.category)) ? body.category : 'other') as BarrierReport['category'];
    const severity = (allowedSev.has(String(body.severity)) ? body.severity : 'medium') as BarrierReport['severity'];

    // Validate optional preview data URL length & image mime
    let safeThumb: string | undefined;
    if (typeof body.photoDataUrl === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(body.photoDataUrl) && body.photoDataUrl.length < 300_000) {
      safeThumb = body.photoDataUrl;
    }

    const { store, report } = addBarrierReport({
      stationId,
      category,
      severity,
      title,
      description,
      suggestedAction: suggestedAction.slice(0, 240),
      hasPhoto: Boolean(body.hasPhoto && safeThumb),
      photoDataUrl: safeThumb,
    });
    res.status(201).json({ report, barrierReports: store.barrierReports });
  });

  // ---- AI 1: Deadline Guardian & Comfort Intent Extractor ----
  app.post('/api/ai/deadline-guardian', async (req: Request, res: Response) => {
    const body = req.body as Partial<{ query: string; language: Lang; currentFromStopId?: string; currentToStopId?: string }>;
    const query = String(body.query || '').trim();
    if (!query || query.length > 400) {
      res.status(400).json({ error: 'Please enter a short question (max 400 characters).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'AI service is not configured. You can still select From, To, and Arrive-by time manually.',
      });
      return;
    }

    const stationsDesc = STATIONS.map((s) => `${s.id}: ${s.name} (${s.nameHi} / ${s.nameGu}) - ${s.landmark}`).join('\n');
    const lang: Lang = body.language === 'hi' || body.language === 'gu' ? body.language : 'en';

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: query,
        system_instruction: `You are AmdavadGo Deadline Guardian for an Ahmedabad BRTS sample project.
ONLY extract structured intent from the rider's message. NEVER invent bus times, fares, or route numbers.
If the rider does not state an arrival time OR destination station clearly, set needsClarification=true and ask one short, helpful clarificationQuestion in ${lang}.
Stations available:
${stationsDesc}
If the rider mentions "less walking", "no stairs", "ramp", "wheelchair", "AC", or "less crowded"/"seats", set the corresponding comfortNeeds booleans.
Current defaults if implied: from=${body.currentFromStopId || 'none'}, to=${body.currentToStopId || 'none'}.
Return targetTime in 24-hour HH:MM format (e.g. "10:00") or null if unclear.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              understood: { type: 'boolean' },
              targetTime: { type: 'string', description: '24h HH:MM or empty string if unknown' },
              fromStopId: { type: 'string', description: 'Valid station ID or empty string' },
              toStopId: { type: 'string', description: 'Valid station ID or empty string' },
              lessWalking: { type: 'boolean' },
              noStairs: { type: 'boolean' },
              preferAC: { type: 'boolean' },
              preferSeats: { type: 'boolean' },
              needsClarification: { type: 'boolean' },
              clarificationQuestion: { type: 'string' },
              summary: { type: 'string' },
            },
            required: ['understood', 'needsClarification', 'summary'],
          },
        },
      });

      const parsed = parseJsonSafe(interaction.output_text);
      if (!parsed) {
        res.status(502).json({ error: 'Could not read AI response.' });
        return;
      }

      const rawFrom = String(parsed.fromStopId || '').trim();
      const rawTo = String(parsed.toStopId || '').trim();
      const rawTime = String(parsed.targetTime || '').trim();

      res.json({
        understood: Boolean(parsed.understood),
        targetTime: /^\d{1,2}:\d{2}$/.test(rawTime) ? rawTime.padStart(5, '0') : null,
        fromStopId: STATION_MAP[rawFrom] ? rawFrom : null,
        toStopId: STATION_MAP[rawTo] ? rawTo : null,
        comfortNeeds: {
          lessWalking: Boolean(parsed.lessWalking),
          noStairs: Boolean(parsed.noStairs),
          preferAC: Boolean(parsed.preferAC),
          preferSeats: Boolean(parsed.preferSeats),
        },
        needsClarification: Boolean(parsed.needsClarification),
        clarificationQuestion: typeof parsed.clarificationQuestion === 'string' && parsed.clarificationQuestion.trim() ? parsed.clarificationQuestion.trim() : null,
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        source: 'ai',
      });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, unavailable: mapped.status === 503 });
    }
  });

  // ---- AI 2: Explain My Risk (strictly explains deterministic inputs, never invents data) ----
  app.post('/api/ai/explain-risk', async (req: Request, res: Response) => {
    const body = req.body as Partial<{
      language: Lang;
      selectedOption: Record<string, unknown>;
      alternativeOption: Record<string, unknown> | null;
      arriveByTime: string;
    }>;

    if (!body.selectedOption || typeof body.selectedOption !== 'object') {
      res.status(400).json({ error: 'Selected bus option is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'AI explanation unavailable. Risk is computed strictly from spare minutes: 10+ min = Safe, 0–9 min = Tight, below 0 = Likely late.',
      });
      return;
    }

    const lang: Lang = body.language === 'hi' || body.language === 'gu' ? body.language : 'en';
    const promptData = JSON.stringify({
      arriveByTime: body.arriveByTime,
      selected: body.selectedOption,
      alternative: body.alternativeOption ?? null,
    });

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: `Explain this calculated BRTS trip risk in plain, concise language (${lang}). State why the risk label was given using ONLY the provided numbers (delay, walk time, spare minutes, crowding reports) and recommend the alternative if provided. Do NOT invent any new times or buses.\nDATA: ${promptData}`,
        system_instruction: 'You are a factual transit risk explainer. Max 3 short sentences. No fluff, no invented facts.',
        store: false,
      });

      const explanation = interaction.output_text?.trim();
      if (!explanation) {
        res.status(502).json({ error: 'No explanation generated.' });
        return;
      }
      res.json({ explanation });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---- AI 5: Photo Barrier Report Draft (Vision) ----
  app.post('/api/ai/barrier-draft', async (req: Request, res: Response) => {
    const body = req.body as Partial<{ imageBase64: string; mimeType: string; stationId?: string; riderNote?: string }>;
    const rawBase64 = String(body.imageBase64 || '').trim();
    const mimeType = String(body.mimeType || '').trim().toLowerCase();

    if (!rawBase64 || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
      res.status(400).json({ error: 'Upload a valid PNG, JPEG, or WebP photo.' });
      return;
    }
    if (rawBase64.length > MAX_IMAGE_BASE64_LEN) {
      res.status(400).json({ error: 'Photo must be smaller than 4 MB.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        unavailable: true,
        error: 'AI photo drafting is unavailable. You can fill in the barrier report manually below.',
      });
      return;
    }

    const base64Clean = rawBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const stationName = body.stationId && STATION_MAP[body.stationId] ? STATION_MAP[body.stationId].name : 'BRTS Station';

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: [
          { type: 'image', mime_type: mimeType, data: base64Clean },
          {
            type: 'text',
            text: `Inspect this transit accessibility barrier photo at ${stationName}. Rider note: "${String(body.riderNote || '').slice(0, 200)}". Draft a short anonymous civic repair report. Set possibleFaceWarning=true if any human face is clearly visible.`,
          },
        ],
        system_instruction:
          'You draft concise, factual BRTS accessibility barrier reports (broken ramp, blocked path, lighting, missing sign, elevator out). Never identify people.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              category: { type: 'string', description: 'One of: broken_ramp, blocked_path, missing_sign, lighting, elevator_out, other' },
              severity: { type: 'string', description: 'One of: low, medium, high' },
              description: { type: 'string' },
              suggestedAction: { type: 'string' },
              possibleFaceWarning: { type: 'boolean' },
            },
            required: ['title', 'category', 'severity', 'description', 'suggestedAction', 'possibleFaceWarning'],
          },
        },
      });

      const parsed = parseJsonSafe(interaction.output_text);
      if (!parsed || typeof parsed.title !== 'string') {
        res.status(502).json({ error: 'Could not draft report from image.' });
        return;
      }

      const validCats = new Set(['broken_ramp', 'blocked_path', 'missing_sign', 'lighting', 'elevator_out', 'other']);
      const validSev = new Set(['low', 'medium', 'high']);

      res.json({
        title: parsed.title,
        category: validCats.has(String(parsed.category)) ? parsed.category : 'other',
        severity: validSev.has(String(parsed.severity)) ? parsed.severity : 'medium',
        description: String(parsed.description || ''),
        suggestedAction: String(parsed.suggestedAction || ''),
        possibleFaceWarning: Boolean(parsed.possibleFaceWarning),
      });
    } catch (err) {
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---- Admin Authentication & CRUD ----
  app.get('/api/admin/status', (req: Request, res: Response) => {
    res.json({
      ...getAdminAuthStatus(),
      authenticated: verifyAdminSession(req.headers.authorization),
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const password = String((req.body as { password?: string })?.password || '');
    const claimed = claimAdminPassword(password);
    if (!claimed.ok) {
      res.status(400).json({ error: claimed.error });
      return;
    }
    const token = createAdminSession();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const password = String((req.body as { password?: string })?.password || '');
    if (!verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Incorrect admin passcode.' });
      return;
    }
    const token = createAdminSession();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    revokeAdminSession(req.headers.authorization);
    res.json({ ok: true });
  });

  app.patch('/api/admin/trips/:tripId', requireAdmin, (req: Request, res: Response) => {
    const tripId = String(req.params.tripId || '');
    const body = req.body as Partial<{ delayMins: number; isAC: boolean; active: boolean; startTime: string }>;
    const patch: Partial<{ delayMins: number; isAC: boolean; active: boolean; startTime: string }> = {};

    if (body.delayMins !== undefined) {
      const d = Number(body.delayMins);
      if (!Number.isFinite(d) || d < 0 || d > 90) {
        res.status(400).json({ error: 'Delay must be between 0 and 90 minutes.' });
        return;
      }
      patch.delayMins = Math.round(d);
    }
    if (typeof body.isAC === 'boolean') patch.isAC = body.isAC;
    if (typeof body.active === 'boolean') patch.active = body.active;
    if (typeof body.startTime === 'string' && /^\d{2}:\d{2}$/.test(body.startTime)) {
      patch.startTime = body.startTime;
    }

    const updated = updateTrip(tripId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/admin/alerts', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Partial<{
      severity: 'info' | 'warning' | 'disruption';
      title: string;
      message: string;
      stationId?: string;
    }>;
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    if (!title || title.length > 140 || !message || message.length > 400) {
      res.status(400).json({ error: 'Alert title and message are required.' });
      return;
    }
    const severity =
      body.severity === 'warning' || body.severity === 'disruption' ? body.severity : 'info';
    const stationId = body.stationId && STATION_MAP[body.stationId] ? body.stationId : undefined;
    const { store, alert } = addAlert({ severity, title, message, stationId });
    res.status(201).json({ alert, alerts: store.alerts });
  });

  app.delete('/api/admin/alerts/:alertId', requireAdmin, (req: Request, res: Response) => {
    const updated = deleteAlert(String(req.params.alertId || ''));
    if (!updated) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    res.json({ alerts: updated.alerts });
  });

  // ---- Feature 2 & 5: Server-Side Reward Config, Verification & Feedback ----
  let rewardConfig: RewardConfig = { ...DEFAULT_REWARD_CONFIG };
  const claimedTickets = new Set<string>();
  const serverFeedback: FeedbackEntry[] = [];
  const feedbackCooldowns = new Map<string, number>();

  app.get('/api/rewards/config', (_req: Request, res: Response) => {
    res.json({ config: rewardConfig });
  });

  app.patch('/api/admin/reward-config', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Partial<RewardConfig>;
    const next: RewardConfig = { ...rewardConfig };
    const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    next.pointsPerJourney = Math.round(clampNum(body.pointsPerJourney, 1, 200, next.pointsPerJourney));
    next.pointsPerKm = Math.round(clampNum(body.pointsPerKm, 0, 20, next.pointsPerKm));
    next.milestone10Bonus = Math.round(clampNum(body.milestone10Bonus, 0, 1000, next.milestone10Bonus));
    next.milestone25Bonus = Math.round(clampNum(body.milestone25Bonus, 0, 2000, next.milestone25Bonus));
    next.privateCarKgPerKm = clampNum(body.privateCarKgPerKm, 0.05, 0.6, next.privateCarKgPerKm);
    next.motorbikeKgPerKm = clampNum(body.motorbikeKgPerKm, 0.02, 0.4, next.motorbikeKgPerKm);
    next.publicBusKgPerKm = clampNum(body.publicBusKgPerKm, 0.005, 0.2, next.publicBusKgPerKm);
    rewardConfig = next;
    res.json({ config: rewardConfig });
  });

  app.post('/api/rewards/verify-journey', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      uid: string;
      ticketCode: string;
      distanceKm: number;
      serviceType: 'BRTS' | 'AMTS';
    }>;
    const uid = String(body.uid || '').trim();
    const ticketCode = String(body.ticketCode || '').trim().toUpperCase();
    const distanceKm = Number(body.distanceKm);
    const serviceType = body.serviceType === 'AMTS' ? 'AMTS' : 'BRTS';

    if (!uid) {
      res.status(401).json({ error: 'Sign in required to verify journeys.' });
      return;
    }
    if (!isValidTicketCode(ticketCode)) {
      res.status(400).json({ error: 'Enter a valid ticket code (e.g. BRTS-AB12CD, AMTS-9921, or RFID-10293).' });
      return;
    }
    const claimKey = `${uid}:${ticketCode}`;
    if (claimedTickets.has(claimKey)) {
      res.status(409).json({ error: 'This ticket code has already been claimed.' });
      return;
    }
    if (!Number.isFinite(distanceKm) || distanceKm < 0.5 || distanceKm > 80) {
      res.status(400).json({ error: 'Distance must be between 0.5 and 80 km.' });
      return;
    }
    claimedTickets.add(claimKey);
    const calc = calculateTripEmissions(distanceKm, serviceType, rewardConfig);
    res.status(201).json({ verified: true, ticketCode, ...calc });
  });

  app.get('/api/feedback', (_req: Request, res: Response) => {
    res.json({ feedback: serverFeedback.slice(0, 80) });
  });

  app.post('/api/feedback', (req: Request, res: Response) => {
    const body = req.body as Partial<FeedbackEntry>;
    const uid = String(body.uid || '').trim();
    const rating = Number(body.rating);
    const routeCode = String(body.routeCode || '').trim().slice(0, 20);
    const description = String(body.description || '').trim().slice(0, 800);

    if (!uid || !routeCode || !description) {
      res.status(400).json({ error: 'Authenticated user, route, and feedback description are required.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    const cooldownKey = `${uid}:${routeCode}:${body.category || 'other'}`;
    const lastTs = feedbackCooldowns.get(cooldownKey) ?? 0;
    if (Date.now() - lastTs < 60_000) {
      res.status(429).json({ error: 'Please wait 1 minute before submitting duplicate feedback for the same route.' });
      return;
    }
    feedbackCooldowns.set(cooldownKey, Date.now());

    const entry: FeedbackEntry = {
      id: body.id && typeof body.id === 'string' ? body.id.slice(0, 64) : `fb_${Date.now()}`,
      uid,
      authorName: String(body.authorName || 'Passenger').slice(0, 60),
      serviceType: body.serviceType === 'AMTS' ? 'AMTS' : 'BRTS',
      busNumber: String(body.busNumber || '').slice(0, 30),
      routeCode,
      stopName: String(body.stopName || '').slice(0, 80),
      rating: rating as 1 | 2 | 3 | 4 | 5,
      category: (body.category || 'other') as FeedbackEntry['category'],
      description,
      photoUrl: typeof body.photoUrl === 'string' && body.photoUrl.startsWith('https://') ? body.photoUrl : undefined,
      createdAt: body.createdAt || new Date().toISOString(),
    };
    serverFeedback.unshift(entry);
    if (serverFeedback.length > 120) serverFeedback.length = 120;
    res.status(201).json({ entry });
  });

  app.post('/api/admin/feedback/:id/respond', requireAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const message = String((req.body as { message?: string })?.message || '').trim().slice(0, 400);
    if (!message) {
      res.status(400).json({ error: 'Response message is required.' });
      return;
    }
    const target = serverFeedback.find((f) => f.id === id);
    if (!target) {
      res.status(404).json({ error: 'Feedback entry not found on server.' });
      return;
    }
    target.response = {
      id: `fbr_${Date.now()}`,
      feedbackId: id,
      responderRole: 'admin',
      message,
      createdAt: new Date().toISOString(),
    };
    res.json({ entry: target });
  });

  // ---- Static / Vite Middleware ----
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AmdavadGo server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start AmdavadGo server:', err);
  process.exit(1);
});
