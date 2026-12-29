import { Bus, Camera, CreditCard, LogOut, MapPin, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPage } from './components/nextbus/AdminPage';
import { CardDemoPage } from './components/nextbus/CardDemoPage';
import { LoginPage } from './components/nextbus/LoginPage';
import { PlanPage } from './components/nextbus/PlanPage';
import { ReportPage } from './components/nextbus/ReportPage';
import { StationsPage } from './components/nextbus/StationsPage';
import { createInitialSeedStore } from './data/nextbusSeed';
import {
  auth,
  initFirebaseAnalytics,
  onAuthStateChanged,
  signOutUser,
  type User,
} from './lib/firebase';
import {
  loadFromFirestore,
  saveBarrierReportToFirestore,
  saveCrowdReportToFirestore,
} from './lib/firestoreStore';
import type {
  BarrierReport,
  ComfortPreferences,
  CrowdReport,
  CrowdReportType,
  DeadlineGuardianResult,
  Lang,
  NextBusStoreData,
  PageId,
  RfidCardState,
  ServiceAlert,
  TimetableTrip,
} from './types/nextbus';
import { planNextBusOptions } from './utils/nextbusEngine';
import { NB_I18N } from './utils/nextbusI18n';

const CARD_STORAGE_KEY = 'amdavadgo_demo_card_v1';
const LANG_STORAGE_KEY = 'amdavadgo_lang_v1';
const THEME_STORAGE_KEY = 'amdavadgo_theme_v1';

type ThemeMode = 'light' | 'dark';

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

const DEFAULT_CARD: RfidCardState = {
  cardId: 'DEMO-0412',
  balanceInr: 120,
  activeTapInStopId: null,
  activeTapInTime: null,
  history: [],
};

function loadInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'gu') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function loadInitialCard(): RfidCardState {
  try {
    const raw = localStorage.getItem(CARD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RfidCardState>;
      if (
        typeof parsed.balanceInr === 'number' &&
        typeof parsed.cardId === 'string' &&
        Array.isArray(parsed.history)
      ) {
        return {
          cardId: parsed.cardId,
          balanceInr: parsed.balanceInr,
          activeTapInStopId: parsed.activeTapInStopId ?? null,
          activeTapInTime: parsed.activeTapInTime ?? null,
          history: parsed.history,
        };
      }
    }
  } catch {
    // Ignore corrupt local state
  }
  return DEFAULT_CARD;
}

export default function App() {
  const [page, setPage] = useState<PageId>('plan');
  const [lang, setLang] = useState<Lang>(loadInitialLang);
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const t = NB_I18N[lang];

  // Auth entry gate: show sign-in / login page first until signed in
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Store data (initialized with sample seed so UI paints cleanly, synced from /api/data)
  const initialSeed = useMemo(() => createInitialSeedStore(), []);
  const [timetable, setTimetable] = useState<TimetableTrip[]>(initialSeed.timetable);
  const [alerts, setAlerts] = useState<ServiceAlert[]>(initialSeed.alerts);
  const [crowdReports, setCrowdReports] = useState<CrowdReport[]>(initialSeed.crowdReports);
  const [barrierReports, setBarrierReports] = useState<BarrierReport[]>(initialSeed.barrierReports);
  const [dataError, setDataError] = useState<string | null>(null);

  // Journey planner state
  const [fromStopId, setFromStopId] = useState('rto');
  const [toStopId, setToStopId] = useState('nehrunagar');
  const [arriveByTime, setArriveByTime] = useState('09:30');
  const [comfort, setComfort] = useState<ComfortPreferences>({
    lessWalking: false,
    noStairs: false,
    preferAC: false,
    preferSeats: false,
  });

  // Stations explorer selection
  const [selectedStationId, setSelectedStationId] = useState('nehrunagar');

  // Simulated RFID card state (stored locally in browser only; no real card numbers)
  const [card, setCard] = useState<RfidCardState>(loadInitialCard);

  // Initialize Firebase Analytics (guarded) and load data from Firestore with graceful fallback
  useEffect(() => {
    let active = true;
    void initFirebaseAnalytics();

    (async () => {
      // 1) Try user's Firestore project (amdavadgo-6355a) first
      const fsRes = await loadFromFirestore();
      if (!active) return;
      if (fsRes.connected && !fsRes.empty && fsRes.data) {
        if (fsRes.data.timetable?.length) setTimetable(fsRes.data.timetable);
        if (fsRes.data.alerts) setAlerts(fsRes.data.alerts);
        if (fsRes.data.crowdReports) setCrowdReports(fsRes.data.crowdReports);
        if (fsRes.data.barrierReports) setBarrierReports(fsRes.data.barrierReports);
        setDataError(null);
        return;
      }

      // 2) Fallback cleanly to Express backend store / sample seed if Firestore is empty or blocked
      try {
        const res = await fetch('/api/data');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as NextBusStoreData;
        if (!active) return;
        if (Array.isArray(data.timetable)) setTimetable(data.timetable);
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
        if (Array.isArray(data.crowdReports)) setCrowdReports(data.crowdReports);
        if (Array.isArray(data.barrierReports)) setBarrierReports(data.barrierReports);
        setDataError(null);
      } catch {
        if (!active) return;
        setDataError(null);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist language & demo RFID card
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CARD_STORAGE_KEY, JSON.stringify(card));
    } catch {
      // ignore
    }
  }, [card]);

  // Deterministic bus option calculation (never AI-invented)
  const options = useMemo(
    () =>
      planNextBusOptions({
        fromStopId,
        toStopId,
        arriveByTime,
        timetable,
        crowdReports,
        comfort,
      }),
    [fromStopId, toStopId, arriveByTime, timetable, crowdReports, comfort],
  );

  const handleToggleComfort = useCallback((key: keyof ComfortPreferences) => {
    setComfort((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSwap = useCallback(() => {
    setFromStopId(toStopId);
    setToStopId(fromStopId);
  }, [fromStopId, toStopId]);

  const handleApplyParsedIntent = useCallback((parsed: DeadlineGuardianResult) => {
    if (parsed.fromStopId) setFromStopId(parsed.fromStopId);
    if (parsed.toStopId) setToStopId(parsed.toStopId);
    if (parsed.targetTime) setArriveByTime(parsed.targetTime);
    if (parsed.comfortNeeds) {
      setComfort((prev) => ({
        lessWalking: parsed.comfortNeeds.lessWalking ?? prev.lessWalking,
        noStairs: parsed.comfortNeeds.noStairs ?? prev.noStairs,
        preferAC: parsed.comfortNeeds.preferAC ?? prev.preferAC,
        preferSeats: parsed.comfortNeeds.preferSeats ?? prev.preferSeats,
      }));
    }
  }, []);

  const handleSubmitCrowdReport = useCallback(
    async (stationId: string, hourOfDay: number, outcome: CrowdReportType) => {
      let createdReport: CrowdReport | null = null;
      try {
        const res = await fetch('/api/crowd-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stationId, hourOfDay, outcome }),
        });
        if (res.ok) {
          const data = (await res.json()) as { report?: CrowdReport; crowdReports?: CrowdReport[] };
          if (data.report) createdReport = data.report;
          if (Array.isArray(data.crowdReports)) {
            setCrowdReports(data.crowdReports);
          }
        }
      } catch {
        // Fallback to local append if offline
      }
      if (!createdReport) {
        createdReport = {
          id: `cr_local_${Date.now()}`,
          stationId,
          hourOfDay,
          outcome,
          createdAt: new Date().toISOString(),
        };
        setCrowdReports((prev) => [createdReport!, ...prev]);
      }
      // Best-effort sync to Firestore project amdavadgo-6355a
      void saveCrowdReportToFirestore(createdReport).catch(() => {});
    },
    [],
  );

  const handleBarrierSubmitted = useCallback((reports: BarrierReport[], created?: BarrierReport) => {
    setBarrierReports(reports);
    if (created) {
      void saveBarrierReportToFirestore(created).catch(() => {});
    }
  }, []);

  const handlePlanFromStation = useCallback((stationId: string) => {
    setFromStopId(stationId);
    setToStopId((curr) => (curr === stationId ? (stationId === 'maninagar' ? 'rto' : 'maninagar') : curr));
    setPage('plan');
  }, []);

  const handleAdminDataUpdated = useCallback((nextTrips: TimetableTrip[], nextAlerts: ServiceAlert[]) => {
    setTimetable(nextTrips);
    setAlerts(nextAlerts);
  }, []);

  const navItems: Array<{ id: Exclude<PageId, 'admin'>; label: string; icon: typeof Bus }> = [
    { id: 'plan', label: t.navPlan, icon: Bus },
    { id: 'stations', label: t.navStations, icon: MapPin },
    { id: 'card', label: t.navCard, icon: CreditCard },
    { id: 'report', label: t.navReport, icon: Camera },
  ];

  const langOptions: Array<{ code: Lang; label: string }> = [
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'हि' },
    { code: 'gu', label: 'ગુ' },
  ];

  const handleSignOut = useCallback(async () => {
    try {
      if (authUser) await signOutUser();
    } catch {
      // ignore
    }
    setAuthUser(null);
    setPage('plan');
  }, [authUser]);

  const userDisplayLabel =
    authUser?.displayName?.split(' ')[0] || authUser?.email?.split('@')[0] || 'Account';

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F2] text-[#12355B] text-sm font-semibold">
        {quotaBanner}
        Loading AmdavadGo...
      </div>
    );
  }

  if (!authUser) {
    return (
      <>
        {quotaBanner}
        <LoginPage
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onAuthenticated={(user) => setAuthUser(user)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F2] text-[#1C1C1C]">
      {quotaBanner}
      {/* Sticky civic top bar */}
      <header className="sticky top-0 z-40 bg-[#12355B] text-white border-b border-[#0E2947]">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPage('plan')}
            className="flex items-center gap-2 font-bold tracking-tight text-lg whitespace-nowrap shrink-0 rounded focus-visible:outline-2 focus-visible:outline-[#F28C28]"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#F28C28] text-[#12355B]">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>{t.brand}</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Light / Dark mode toggle */}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              aria-pressed={theme === 'dark'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/25 bg-[#0E2947] text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Language segmented toggle */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-lg border border-white/25 bg-[#0E2947] p-0.5"
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  aria-pressed={lang === opt.code}
                  className={`min-h-[32px] min-w-[32px] px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    lang === opt.code
                      ? 'bg-[#F28C28] text-[#12355B]'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Admin link */}
            <button
              type="button"
              onClick={() => setPage('admin')}
              aria-label={t.navAdmin}
              aria-current={page === 'admin' ? 'page' : undefined}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                page === 'admin'
                  ? 'bg-[#F28C28] border-[#F28C28] text-[#12355B]'
                  : 'border-white/25 bg-transparent text-white hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.navAdmin}</span>
            </button>

            {/* Sign out */}
            <button
              type="button"
              onClick={handleSignOut}
              title={`Sign out (${userDisplayLabel})`}
              aria-label={`Sign out (${userDisplayLabel})`}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-white/25 bg-transparent text-white hover:bg-white/10 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">{userDisplayLabel}</span>
            </button>
          </div>
        </div>

        {/* Compact unofficial / sample data notice strip */}
        <div className="bg-[#FFF8EB] text-[#6B3A06] border-b border-[#F28C28]/40">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 py-1 text-[11px] font-medium flex flex-wrap items-center justify-between gap-2">
            <span>{t.unofficialBanner}</span>
            {dataError && <span className="text-[#9A3412] font-semibold">{dataError}</span>}
          </div>
        </div>
      </header>

      {/* Main page content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-4 py-4 pb-24">
        {page === 'plan' && (
          <PlanPage
            lang={lang}
            t={t}
            fromStopId={fromStopId}
            toStopId={toStopId}
            arriveByTime={arriveByTime}
            comfort={comfort}
            onChangeFrom={setFromStopId}
            onChangeTo={setToStopId}
            onChangeArriveBy={setArriveByTime}
            onToggleComfort={handleToggleComfort}
            onSwap={handleSwap}
            onApplyParsedIntent={handleApplyParsedIntent}
            options={options}
            alerts={alerts}
            isDark={theme === 'dark'}
          />
        )}

        {page === 'stations' && (
          <StationsPage
            lang={lang}
            t={t}
            timetable={timetable}
            crowdReports={crowdReports}
            selectedStationId={selectedStationId}
            onSelectStation={setSelectedStationId}
            onSubmitCrowdReport={handleSubmitCrowdReport}
            onPlanFromStation={handlePlanFromStation}
          />
        )}

        {page === 'card' && (
          <CardDemoPage
            lang={lang}
            t={t}
            card={card}
            onUpdateCard={setCard}
          />
        )}

        {page === 'report' && (
          <ReportPage
            lang={lang}
            t={t}
            barrierReports={barrierReports}
            onSubmitted={handleBarrierSubmitted}
          />
        )}

        {page === 'admin' && (
          <AdminPage
            t={t}
            timetable={timetable}
            alerts={alerts}
            onDataUpdated={handleAdminDataUpdated}
          />
        )}
      </main>

      {/* Fixed bottom navigation bar: Plan, Stations, Card, Report */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#12355B]/15"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-xs font-semibold transition-colors border-t-2 ${
                  active
                    ? 'border-[#F28C28] text-[#12355B] bg-[#F7F7F2]'
                    : 'border-transparent text-[#4B5563] hover:text-[#12355B] hover:bg-[#F7F7F2]/60'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#12355B]' : 'text-[#4B5563]'}`} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
