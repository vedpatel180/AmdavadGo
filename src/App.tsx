import {
  Bus,
  Camera,
  CreditCard,
  History,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  PackageSearch,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FeedbackPage } from './components/features/FeedbackPage';
import { GreenRewardsPage } from './components/features/GreenRewardsPage';
import { LostFoundPage } from './components/features/LostFoundPage';
import { ProfilePage } from './components/features/ProfilePage';
import { SafetyPage } from './components/features/SafetyPage';
import { TravelHistoryPage } from './components/features/TravelHistoryPage';
import { VoiceSearchPage } from './components/features/VoiceSearchPage';
import { AdminPage } from './components/nextbus/AdminPage';
import { CardDemoPage } from './components/nextbus/CardDemoPage';
import { LoginPage } from './components/nextbus/LoginPage';
import { PlanPage } from './components/nextbus/PlanPage';
import { ReportPage } from './components/nextbus/ReportPage';
import { StationsPage } from './components/nextbus/StationsPage';
import { createInitialSeedStore } from './data/nextbusSeed';
import { loadTravelHistory } from './lib/featuresService';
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
import type { VerifiedJourneyRecord } from './types/features';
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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

  // Verified travel history (synced with Firestore when available, local fallback per user)
  const [journeys, setJourneys] = useState<VerifiedJourneyRecord[]>([]);

  useEffect(() => {
    if (!authUser?.uid) {
      setJourneys([]);
      return;
    }
    let active = true;
    void loadTravelHistory(authUser.uid).then((rows) => {
      if (active) setJourneys(rows);
    });
    return () => {
      active = false;
    };
  }, [authUser?.uid]);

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

  const handleJourneyAdded = useCallback((record: VerifiedJourneyRecord) => {
    setJourneys((prev) => {
      if (prev.some((item) => item.ticketCode === record.ticketCode)) return prev;
      return [record, ...prev];
    });
  }, []);

  const handleOpenRoute = useCallback((fromId: string, toId: string) => {
    setFromStopId(fromId);
    setToStopId(toId);
    setPage('plan');
  }, []);

  const handleVoiceDestination = useCallback((stopId: string) => {
    setToStopId(stopId);
    setPage('plan');
  }, []);

  const featureNavItems: Array<{ id: Exclude<PageId, 'admin'>; label: string; icon: typeof Bus; danger?: boolean }> = [
    { id: 'plan', label: t.navPlan, icon: Bus },
    { id: 'voice', label: 'Voice', icon: Mic },
    { id: 'stations', label: t.navStations, icon: MapPin },
    { id: 'card', label: t.navCard, icon: CreditCard },
    { id: 'safety', label: 'SOS', icon: ShieldAlert, danger: true },
    { id: 'rewards', label: 'Rewards', icon: Leaf },
    { id: 'lostfound', label: 'Lost & Found', icon: PackageSearch },
    { id: 'history', label: 'History', icon: History },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: UserIcon },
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
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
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
            {/* Prominent Emergency SOS button accessible from every page */}
            <button
              type="button"
              onClick={() => setPage('safety')}
              aria-label="Open Emergency SOS & Safety"
              aria-current={page === 'safety' ? 'page' : undefined}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] border border-[#FCA5A5]/40 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>SOS</span>
            </button>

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

            {/* Mobile right-side navigation drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label={mobileNavOpen ? 'Close navigation panel' : 'Open navigation panel'}
              aria-expanded={mobileNavOpen}
              className="lg:hidden min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/25 bg-[#0E2947] text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Compact unofficial / sample data notice strip */}
        <div className="bg-[#FFF8EB] text-[#6B3A06] border-b border-[#F28C28]/40">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 py-1 text-[11px] font-medium flex flex-wrap items-center justify-between gap-2">
            <span>{t.unofficialBanner}</span>
            {dataError && <span className="text-[#9A3412] font-semibold">{dataError}</span>}
          </div>
        </div>
      </header>

      {/* Main layout: Page content on left, sticky Navigation panel on right */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-4 py-4 pb-8 flex items-start gap-4">
        <main className="flex-1 min-w-0">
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
            timetable={timetable}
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
            uid={authUser.uid}
            userName={authUser.displayName || userDisplayLabel}
            onJourneyCompleted={handleJourneyAdded}
          />
        )}

        {page === 'voice' && (
          <VoiceSearchPage
            lang={lang}
            onSelectDestination={handleVoiceDestination}
          />
        )}

        {page === 'safety' && (
          <SafetyPage
            uid={authUser.uid}
            passengerName={authUser.displayName || userDisplayLabel}
            activeRouteCode={options[0]?.routeCode}
          />
        )}

        {page === 'rewards' && (
          <GreenRewardsPage
            uid={authUser.uid}
            userName={authUser.displayName || userDisplayLabel}
            journeys={journeys}
            onJourneyAdded={handleJourneyAdded}
          />
        )}

        {page === 'lostfound' && (
          <LostFoundPage
            uid={authUser.uid}
            displayName={authUser.displayName || userDisplayLabel}
          />
        )}

        {page === 'history' && (
          <TravelHistoryPage
            lang={lang}
            isDark={theme === 'dark'}
            journeys={journeys}
          />
        )}

        {page === 'feedback' && (
          <FeedbackPage
            uid={authUser.uid}
            authorName={authUser.displayName || userDisplayLabel}
          />
        )}

        {page === 'profile' && (
          <ProfilePage
            uid={authUser.uid}
            displayName={authUser.displayName || userDisplayLabel}
            email={authUser.email || ''}
            journeys={journeys}
            onNavigate={setPage}
            onOpenRoute={handleOpenRoute}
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

        {/* Desktop Right-Side Navigation Panel */}
        <aside
          aria-label="Platform navigation panel"
          className="nb-right-nav hidden lg:block w-[204px] shrink-0 sticky top-[100px] bg-white border border-[#D4D8D2] rounded-[8px] p-2 shadow-xs"
        >
          <div className="px-2.5 pt-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            Navigation
          </div>
          <nav aria-label="Platform features navigation" className="flex flex-col gap-1">
            {featureNavItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPage(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[36px] px-2.5 rounded-[6px] inline-flex items-center gap-2.5 text-[13px] font-semibold text-left transition-colors cursor-pointer ${
                    active
                      ? item.danger
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-[#12355B] text-white'
                      : item.danger
                        ? 'text-[#B91C1C] hover:bg-[#FEE2E2]'
                        : 'text-[#4B5563] hover:text-[#12355B] hover:bg-[#F7F7F2]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>
      </div>

      {/* Mobile / Tablet Right-Side Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-black/45">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation panel"
            className="nb-right-nav w-[250px] max-w-[82vw] h-full bg-white border-l border-[#D4D8D2] p-3 flex flex-col gap-2 overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7E2]">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#12355B]">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation panel"
                className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#4B5563] hover:bg-[#F7F7F2] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile navigation panel" className="flex flex-col gap-1">
              {featureNavItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPage(item.id);
                      setMobileNavOpen(false);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[40px] px-3 rounded-[6px] inline-flex items-center gap-2.5 text-[14px] font-semibold text-left transition-colors cursor-pointer ${
                      active
                        ? item.danger
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-[#12355B] text-white'
                        : item.danger
                          ? 'text-[#B91C1C] hover:bg-[#FEE2E2]'
                          : 'text-[#4B5563] hover:text-[#12355B] hover:bg-[#F7F7F2]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
