import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Footprints,
  Info,
  MapPin,
  Mic,
  MicOff,
  Repeat,
  Users,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { STATIONS, STATION_MAP, getStationName } from '../../data/nextbusSeed';
import type {
  BusOption,
  ComfortPreferences,
  DeadlineGuardianResult,
  Lang,
  ServiceAlert,
  TimetableTrip,
  TransportMode,
} from '../../types/nextbus';
import { buildRiskExplanation } from '../../utils/nextbusEngine';
import type { NextBusStrings } from '../../utils/nextbusI18n';
import { RouteMap } from './RouteMap';

interface PlanPageProps {
  lang: Lang;
  t: NextBusStrings;
  fromStopId: string;
  toStopId: string;
  arriveByTime: string;
  comfort: ComfortPreferences;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  onChangeArriveBy: (val: string) => void;
  onToggleComfort: (key: keyof ComfortPreferences) => void;
  onSwap: () => void;
  onApplyParsedIntent: (parsed: DeadlineGuardianResult) => void;
  options: BusOption[];
  alerts: ServiceAlert[];
  timetable: TimetableTrip[];
  isDark: boolean;
}

export function PlanPage({
  lang,
  t,
  fromStopId,
  toStopId,
  arriveByTime,
  comfort,
  onChangeFrom,
  onChangeTo,
  onChangeArriveBy,
  onToggleComfort,
  onSwap,
  onApplyParsedIntent,
  options,
  alerts,
  timetable,
  isDark,
}: PlanPageProps) {
  const [askText, setAskText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<{ kind: 'info' | 'question' | 'error'; text: string } | null>(null);
  const [modeFilter, setModeFilter] = useState<'all' | 'multimodal' | 'brts' | 'amts' | 'metro'>('all');
  const [selectedMapTripId, setSelectedMapTripId] = useState<string | null>(null);

  // Voice privacy prompt
  const [askMicPermission, setAskMicPermission] = useState(false);
  const [listening, setListening] = useState(false);

  // Explain My Risk toggle state keyed by tripId (rendered instantaneously)
  const [expandedRiskIds, setExpandedRiskIds] = useState<Record<string, boolean>>({});

  const getModePillClass = (mode: TransportMode) => {
    if (mode === 'AMTS') return 'bg-[#F28C28] text-[#12355B]';
    if (mode === 'METRO') return 'bg-[#0F766E] text-white';
    if (mode === 'WALK') return 'bg-[#E8ECEF] text-[#1C1C1C] border border-[#CBD0C8]';
    return 'bg-[#12355B] text-white';
  };

  const submitAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = askText.trim();
    if (!query || aiLoading) return;

    setAiLoading(true);
    setAiNotice(null);

    try {
      const resp = await fetch('/api/ai/deadline-guardian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          language: lang,
          currentFromStopId: fromStopId,
          currentToStopId: toStopId,
        }),
      });
      const data = (await resp.json()) as Partial<DeadlineGuardianResult> & { error?: string; unavailable?: boolean };

      if (!resp.ok || data.error) {
        setAiNotice({
          kind: 'error',
          text: data.error || 'AI service unavailable. Please pick stations and time manually below.',
        });
      } else {
        onApplyParsedIntent(data as DeadlineGuardianResult);
        if (data.needsClarification && data.clarificationQuestion) {
          setAiNotice({ kind: 'question', text: data.clarificationQuestion });
        } else if (data.summary) {
          setAiNotice({ kind: 'info', text: `${data.summary} (Calculated using sample timetable.)` });
        }
      }
    } catch {
      setAiNotice({
        kind: 'error',
        text: 'Could not reach AI service. Manual trip planning still works below.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const startVoiceInput = () => {
    setAskMicPermission(false);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecLike; webkitSpeechRecognition?: new () => SpeechRecLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setAiNotice({ kind: 'info', text: 'Voice typing is not supported in this browser. Please type your request.' });
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'gu' ? 'gu-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);

    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript;
      if (transcript) setAskText(transcript);
    };
    rec.onerror = () => {
      setAiNotice({ kind: 'info', text: 'Could not hear speech. Please type instead.' });
      setListening(false);
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleExplainRisk = (opt: BusOption) => {
    setExpandedRiskIds((prev) => ({ ...prev, [opt.tripId]: !prev[opt.tripId] }));
  };

  const renderRiskBadge = (opt: BusOption) => {
    if (opt.risk === 'safe') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#DCFCE7] text-[#14532D] border border-[#86EFAC] text-[12px] font-bold">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.riskSafe}</span>
        </span>
      );
    }
    if (opt.risk === 'tight') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D] text-[12px] font-bold">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.riskTight}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#FEE2E2] text-[#7F1D1D] border border-[#FCA5A5] text-[12px] font-bold">
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t.riskLate}</span>
      </span>
    );
  };

  const relevantAlerts = alerts.filter(
    (a) => !a.stationId || a.stationId === fromStopId || a.stationId === toStopId,
  );

  return (
    <div className="w-full">
      {/* Relevant Route Alerts */}
      {relevantAlerts.length > 0 && (
        <div className="mb-4 space-y-2">
          {relevantAlerts.slice(0, 2).map((al) => (
            <div
              key={al.id}
              className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-[6px] bg-[#FFF8EB] border border-[#F28C28]/60 text-[13px] text-[#1C1C1C]"
            >
              <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-bold">{al.title}: </span>
                <span>{al.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Desktop: Results beside Map; Mobile: Single column */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,390px)_1fr] xl:grid-cols-[minmax(0,450px)_1fr] gap-4 items-start">
        {/* Left Column: Planner Form + Results */}
        <div className="space-y-4">
          {/* Home Planner Card */}
          <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-4">
            <div>
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#12355B]">
                {t.homeTitle}
              </h1>
              <p className="text-[13px] text-[#4B5563] mt-0.5">{t.homeSub}</p>
            </div>

            {/* Ask in your own words (Deadline Guardian AI) */}
            <form onSubmit={submitAskAI} className="space-y-2">
              <label htmlFor="ask-ai-input" className="block text-[13px] font-semibold text-[#12355B]">
                {t.askTitle}
              </label>
              <div className="flex gap-2">
                <input
                  id="ask-ai-input"
                  type="text"
                  value={askText}
                  onChange={(e) => setAskText(e.target.value)}
                  placeholder={t.askPlaceholder}
                  className="flex-1 min-w-0 min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px] text-[#1C1C1C] placeholder:text-[#6B7280]"
                />
                <button
                  type="button"
                  onClick={() => (listening ? setListening(false) : setAskMicPermission(true))}
                  aria-label={t.voiceButton}
                  title={t.voiceButton}
                  className={`min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-[6px] border cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-white text-[#12355B] border-[#CBD0C8] hover:bg-[#F7F7F2]'
                  }`}
                >
                  {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
              </div>

              {askMicPermission && (
                <div className="p-3 rounded-[6px] bg-[#F7F7F2] border border-[#12355B] text-[12px]">
                  <p className="font-semibold text-[#12355B]">Use microphone for voice input?</p>
                  <p className="text-[#4B5563] mt-0.5">
                    Audio is processed only by your browser to fill the text box. AmdavadGo does not record or store audio.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={startVoiceInput}
                      className="min-h-[40px] px-3 rounded-[4px] bg-[#12355B] text-white font-semibold cursor-pointer"
                    >
                      Allow microphone
                    </button>
                    <button
                      type="button"
                      onClick={() => setAskMicPermission(false)}
                      className="min-h-[40px] px-3 rounded-[4px] border border-[#CBD0C8] bg-white text-[#1C1C1C] font-semibold cursor-pointer"
                    >
                      Type instead
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={aiLoading || !askText.trim()}
                className="w-full min-h-[44px] rounded-[6px] bg-[#F28C28] hover:bg-[#DE7B1A] disabled:bg-[#E5E7EB] disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#12355B] font-bold text-[14px] cursor-pointer transition-colors"
              >
                {aiLoading ? 'Checking your request...' : t.askButton}
              </button>

              {aiNotice && (
                <div
                  role="status"
                  className={`p-3 rounded-[6px] text-[13px] border flex items-start gap-2 ${
                    aiNotice.kind === 'error'
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#7F1D1D]'
                      : aiNotice.kind === 'question'
                        ? 'bg-[#FFF8EB] border-[#F28C28] text-[#1C1C1C]'
                        : 'bg-[#EFF6FF] border-[#93C5FD] text-[#12355B]'
                  }`}
                >
                  <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{aiNotice.text}</span>
                </div>
              )}
            </form>

            <div className="border-t border-[#E5E7E2] pt-4 space-y-3">
              {/* From / Swap / To */}
              <div className="space-y-2">
                <div>
                  <label htmlFor="nb-from" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                    {t.from}
                  </label>
                  <select
                    id="nb-from"
                    value={fromStopId}
                    onChange={(e) => onChangeFrom(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[15px] font-medium text-[#1C1C1C]"
                  >
                    {STATIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {getStationName(s, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 border-t border-[#E5E7E2]" />
                  <button
                    type="button"
                    onClick={onSwap}
                    aria-label="Swap stations"
                    title="Swap stations"
                    className="min-h-[38px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[#12355B] hover:bg-[#E8ECEF] text-[12px] font-semibold cursor-pointer"
                  >
                    <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                    <span>Swap</span>
                  </button>
                  <div className="flex-1 border-t border-[#E5E7E2]" />
                </div>

                <div>
                  <label htmlFor="nb-to" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                    {t.to}
                  </label>
                  <select
                    id="nb-to"
                    value={toStopId}
                    onChange={(e) => onChangeTo(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[15px] font-medium text-[#1C1C1C]"
                  >
                    {STATIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {getStationName(s, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Arrive by */}
              <div>
                <label htmlFor="nb-arrive-by" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                  {t.arriveBy}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="nb-arrive-by"
                    type="time"
                    value={arriveByTime}
                    onChange={(e) => onChangeArriveBy(e.target.value)}
                    className="flex-1 min-w-[140px] min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white font-mono text-[16px] font-semibold text-[#1C1C1C] tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {['09:30', '10:00', '18:30'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onChangeArriveBy(preset)}
                        className={`min-h-[46px] px-2.5 rounded-[6px] border font-mono text-[12px] font-semibold tabular-nums cursor-pointer ${
                          arriveByTime === preset
                            ? 'bg-[#12355B] text-white border-[#12355B]'
                            : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Comfort Route Preferences */}
              <div>
                <p className="text-[12px] font-semibold text-[#12355B] mb-1.5">{t.comfortLabel}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'lessWalking', label: t.lessWalking },
                      { key: 'noStairs', label: t.noStairs },
                      { key: 'preferAC', label: t.preferAC },
                      { key: 'preferSeats', label: t.preferSeats },
                    ] as const
                  ).map((item) => {
                    const active = comfort[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onToggleComfort(item.key)}
                        className={`min-h-[42px] px-3 rounded-[6px] border text-[13px] font-semibold text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#12355B] text-white border-[#12355B]'
                            : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8] hover:border-[#12355B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Results List */}
          <section aria-label="Transit route options" className="space-y-3">
            {options.length > 0 && fromStopId !== toStopId && (
              <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Transit mode filter">
                  {(
                    [
                      { id: 'all', label: `All (${options.length})` },
                      {
                        id: 'multimodal',
                        label: `Multi-Modal (${options.filter((o) => o.network === 'Multi-Modal' || o.network === 'BRTS + AMTS').length})`,
                      },
                      { id: 'brts', label: `BRTS (${options.filter((o) => (o.network || 'BRTS') === 'BRTS').length})` },
                      { id: 'amts', label: `AMTS (${options.filter((o) => o.network === 'AMTS').length})` },
                      { id: 'metro', label: `Metro (${options.filter((o) => o.network === 'METRO').length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setModeFilter(tab.id)}
                      aria-pressed={modeFilter === tab.id}
                      className={`min-h-[34px] px-2.5 rounded-[5px] text-[12px] font-semibold border transition-colors cursor-pointer ${
                        modeFilter === tab.id
                          ? 'bg-[#12355B] text-white border-[#12355B]'
                          : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8] hover:border-[#12355B]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {(() => {
                  const bestCombo =
                    options.find((o) => o.isBestCombo) ||
                    options.find((o) => o.network === 'Multi-Modal' || o.network === 'BRTS + AMTS');
                  const bestOverall = options[0];
                  if (!bestOverall) return null;
                  const net = bestOverall.network || 'BRTS';
                  const bestLabel =
                    net === 'Multi-Modal' || net === 'BRTS + AMTS'
                      ? `${bestOverall.modeComboLabel || 'Multi-Modal'} (${bestOverall.routeCode})`
                      : net === 'METRO'
                        ? `Metro ${bestOverall.routeCode}`
                        : `${net} ${bestOverall.routeCode}`;

                  return (
                    <div className="space-y-1.5">
                      <div className="px-2.5 py-2 rounded-[6px] bg-[#FFF8EB] border border-[#F28C28]/45 text-[12px] text-[#1C1C1C] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#12355B]">Best route: </span>
                          <span className="font-semibold">{bestLabel}</span>{' '}
                          <span className="font-mono">
                            ({bestOverall.totalTripMins} min total · Est. ₹{bestOverall.fareInr})
                          </span>
                        </div>
                        {bestCombo && bestCombo.tripId !== bestOverall.tripId && (
                          <button
                            type="button"
                            onClick={() => {
                              setModeFilter('multimodal');
                              setSelectedMapTripId(bestCombo.tripId);
                            }}
                            className="text-[11px] font-bold text-[#12355B] underline cursor-pointer"
                          >
                            View best multi-modal ({bestCombo.modeComboLabel || bestCombo.routeCode})
                          </button>
                        )}
                      </div>

                      {bestCombo && (
                        <div className="px-2.5 py-2 rounded-[6px] bg-[#F0F4F8] border border-[#CBD5E1] text-[12px] text-[#1C1C1C] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#0F766E]">Best Multi-Modal Mix:</span>
                            {(bestCombo.modesUsed || []).map((m, idx) => (
                              <span key={`${m}_${idx}`} className="inline-flex items-center gap-1">
                                {idx > 0 && <ArrowRight className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />}
                                <span className={`px-1.5 py-0.5 rounded-[3px] font-mono text-[10px] font-bold ${getModePillClass(m)}`}>
                                  {m === 'METRO' ? 'Metro' : m === 'WALK' ? 'Walk' : m}
                                </span>
                              </span>
                            ))}
                            {bestCombo.transferPoints && bestCombo.transferPoints.length > 0 && (
                              <span className="text-[#4B5563]">
                                · via {bestCombo.transferPoints.map((tp) => tp.stopName).join(' → ')}
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-bold text-[#12355B]">
                            {bestCombo.totalTripMins}m · ₹{bestCombo.fareInr}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {fromStopId === toStopId ? (
              <div className="p-4 rounded-[8px] bg-white border border-[#D4D8D2] text-[14px] text-[#4B5563]">
                Choose two different stations to calculate Leave-by times.
              </div>
            ) : options.length === 0 ? (
              <div className="p-4 rounded-[8px] bg-white border border-[#D4D8D2] text-[14px] text-[#4B5563]">
                No sample BRTS, AMTS, or Metro options arrive close to <span className="font-mono font-bold">{arriveByTime}</span>. Try 09:30, 10:00, or 18:30.
              </div>
            ) : (() => {
              const filteredOptions = options.filter((o) => {
                const net = o.network || 'BRTS';
                if (modeFilter === 'multimodal') return net === 'Multi-Modal' || net === 'BRTS + AMTS';
                if (modeFilter === 'brts') return net === 'BRTS';
                if (modeFilter === 'amts') return net === 'AMTS';
                if (modeFilter === 'metro') return net === 'METRO';
                return true;
              });
              if (filteredOptions.length === 0) {
                return (
                  <div className="p-4 rounded-[8px] bg-white border border-[#D4D8D2] text-[14px] text-[#4B5563]">
                    No routes matched the <strong className="uppercase">{modeFilter}</strong> filter for this corridor. Switch back to <strong>All</strong> to view available routes.
                  </div>
                );
              }
              return filteredOptions.map((opt, idx) => {
                const isExpanded = Boolean(expandedRiskIds[opt.tripId]);
                const isBest = idx === 0;
                const net = opt.network || 'BRTS';
                const isCombo = net === 'Multi-Modal' || net === 'BRTS + AMTS';
                const forecastLabel = opt.forecast.labelKey ? t[opt.forecast.labelKey] : opt.forecast.label;
                const walkTotal = opt.totalWalkMins ?? opt.walkToStationMins;
                const isMapActive = selectedMapTripId
                  ? selectedMapTripId === opt.tripId
                  : idx === 0;
                const alternative =
                  options.find((o) => o.tripId !== opt.tripId && o.risk === 'safe' && o.spareMins > opt.spareMins) ||
                  options.find((o) => o.tripId !== opt.tripId && o.risk === 'safe') ||
                  options.find((o) => o.tripId !== opt.tripId) ||
                  null;
                return (
                  <article
                    key={opt.tripId}
                    className={`bg-white rounded-[8px] border p-4 space-y-3 ${
                      isBest ? 'border-[#12355B] ring-1 ring-[#12355B]/15' : 'border-[#D4D8D2]'
                    }`}
                  >
                    {/* Top row: Large "Leave by 9:05" + Risk label */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[12px] font-semibold text-[#4B5563]">
                          {isBest ? 'Best match · ' : opt.isBestCombo ? 'Best Multi-Modal · ' : ''}
                          {t.leaveBy}
                        </div>
                        <div className="font-mono text-[32px] font-bold leading-tight tracking-tight text-[#12355B] tabular-nums">
                          {opt.leaveByDisplay}{' '}
                          <span className="text-[15px] font-semibold text-[#4B5563]">
                            {opt.leaveByPeriod}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {renderRiskBadge(opt)}
                        <span className="font-mono text-[12px] font-semibold tabular-nums text-[#4B5563]">
                          {opt.spareMins >= 0
                            ? `${opt.spareMins} min ${t.spareLabel}`
                            : `${Math.abs(opt.spareMins)} min ${t.lateByLabel}`}
                        </span>
                      </div>
                    </div>

                    {/* Route, Bus Time, Fare */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7E2] text-[13px]">
                      <div className="flex flex-wrap items-center gap-2">
                        {isCombo ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#0F766E] text-white font-mono text-[12px] font-bold">
                            <Repeat className="h-3 w-3" aria-hidden="true" />
                            <span>{opt.modeComboLabel || 'Multi-Modal'}</span>
                          </span>
                        ) : net === 'METRO' ? (
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#0F766E] text-white font-mono text-[12px] font-bold">
                            Metro {opt.routeCode}
                          </span>
                        ) : net === 'AMTS' ? (
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#F28C28] text-[#12355B] font-mono text-[12px] font-bold">
                            AMTS {opt.routeCode}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#12355B] text-white font-mono text-[12px] font-bold">
                            BRTS {opt.routeCode}
                          </span>
                        )}
                        <span className="font-semibold text-[#1C1C1C]">
                          {isCombo ? opt.routeCode : opt.label}
                        </span>
                        {opt.delayMins > 0 && (
                          <span className="font-mono text-[12px] font-semibold text-[#B45309]">
                            +{opt.delayMins}m delay (sim)
                          </span>
                        )}
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-[16px] font-bold text-[#1C1C1C]">₹{opt.fareInr}</div>
                        <div className="text-[10px] font-sans text-[#525866]">Est. total fare</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#4B5563] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Board {opt.boardTimeDisplay} → Arrive {opt.arriveTimeDisplay}
                      </span>
                      <span className="font-semibold text-[#12355B]">· {opt.totalTripMins} min total</span>
                      <span>· {walkTotal}m walk</span>
                    </div>

                    {/* Transfer Points Summary */}
                    {opt.transferPoints && opt.transferPoints.length > 0 && (
                      <div className="px-2.5 py-2 rounded-[6px] bg-[#FFF8EB] border border-[#F28C28]/45 space-y-1 text-[12px]">
                        <div className="font-bold text-[#12355B] inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                          <span>
                            Transfer Point{opt.transferPoints.length > 1 ? 's' : ''} ({opt.transferPoints.length})
                          </span>
                        </div>
                        {opt.transferPoints.map((tp, tpIdx) => (
                          <div key={`${tp.stopId}_${tpIdx}`} className="text-[#1C1C1C] flex flex-wrap items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${getModePillClass(tp.fromMode)}`}>
                              {tp.fromMode === 'METRO' ? 'Metro' : tp.fromMode}
                            </span>
                            <ArrowRight className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />
                            <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${getModePillClass(tp.toMode)}`}>
                              {tp.toMode === 'METRO' ? 'Metro' : tp.toMode}
                            </span>
                            <span>{tp.instruction}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Multi-Modal Leg-by-Leg Breakdown (BRTS, AMTS, Metro, Walk) */}
                    {opt.legs && opt.legs.length > 0 && (
                      <div className="p-2.5 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2] space-y-1.5 text-[12px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#12355B]">Multi-Modal Journey Steps</span>
                          {opt.fareBreakdown && (
                            <span className="font-mono text-[11px] font-semibold text-[#4B5563]">
                              {opt.fareBreakdown}
                            </span>
                          )}
                        </div>
                        {opt.legs.map((leg, legIdx) => (
                          <div key={`${leg.routeCode}_${legIdx}`} className="flex flex-wrap items-center justify-between gap-2 py-0.5 border-t border-[#E5E7E2]/70 first:border-t-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${getModePillClass(leg.network)}`}
                              >
                                {leg.network === 'WALK' && <Footprints className="h-2.5 w-2.5" aria-hidden="true" />}
                                {leg.network === 'METRO'
                                  ? `Metro ${leg.routeCode}`
                                  : leg.network === 'WALK'
                                    ? 'Walk'
                                    : `${leg.network} ${leg.routeCode}`}
                              </span>
                              <span className="font-medium text-[#1C1C1C]">
                                {leg.fromStopName} <ArrowRight className="inline h-3 w-3 mx-0.5" aria-hidden="true" /> {leg.toStopName}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#4B5563]">
                              {leg.travelMins}m ({leg.boardTimeDisplay}–{leg.arriveTimeDisplay}) ·{' '}
                              {leg.fareInr === 0 ? '₹0' : `₹${leg.fareInr}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Comfort Notes */}
                    {opt.comfortNotes.length > 0 && (
                      <div className="text-[12px] text-[#12355B] font-medium">
                        {opt.comfortNotes.join(' · ')}
                      </div>
                    )}

                    {/* Left-Behind Forecast */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2] text-[12px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C1C1C]">
                        <Users className="h-4 w-4 text-[#12355B]" aria-hidden="true" />
                        {t.leftBehindTitle}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          opt.forecast.level === 'high'
                            ? 'text-[#B91C1C]'
                            : opt.forecast.level === 'moderate'
                              ? 'text-[#B45309]'
                              : 'text-[#15803D]'
                        }`}
                      >
                        {forecastLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#525866] -mt-1.5">
                      {opt.forecast.status === 'available'
                        ? `${opt.forecast.note} Predicted from anonymous rider reports.`
                        : opt.forecast.note}
                    </p>

                    {/* Explain My Risk + Highlight Route on Map */}
                    <div className="pt-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => handleExplainRisk(opt)}
                          className="min-h-[40px] px-3 rounded-[6px] border border-[#12355B] text-[#12355B] hover:bg-[#12355B] hover:text-white text-[13px] font-semibold transition-colors cursor-pointer"
                        >
                          {isExpanded ? t.hideExplanation : t.explainRisk}
                        </button>
                        {isCombo && (
                          <button
                            type="button"
                            aria-pressed={isMapActive}
                            onClick={() => setSelectedMapTripId(opt.tripId)}
                            className={`min-h-[40px] px-3 rounded-[6px] border text-[12px] font-semibold transition-colors cursor-pointer ${
                              isMapActive
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8] hover:border-[#0F766E]'
                            }`}
                          >
                            {isMapActive ? 'Shown on map' : 'Show transfers on map'}
                          </button>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="p-3 rounded-[6px] bg-[#F0F4F8] border border-[#CBD5E1] text-[13px] text-[#1C1C1C] leading-relaxed">
                          {buildRiskExplanation(opt, alternative, arriveByTime, lang, forecastLabel)}
                        </div>
                      )}
                    </div>
                  </article>
                );
              });
            })()}
          </section>
        </div>

        {/* Right Column (Desktop): Google Maps */}
        <aside className="lg:sticky lg:top-[100px] h-[340px] lg:h-[calc(100dvh-132px)] min-h-[340px]">
          <RouteMap
            lang={lang}
            fromStopId={fromStopId}
            toStopId={toStopId}
            activeOption={
              (selectedMapTripId && options.find((o) => o.tripId === selectedMapTripId)) ||
              options.find((o) => o.isBestCombo) ||
              options[0] ||
              null
            }
            timetable={timetable}
            isDark={isDark}
            onSelectStop={(id) => {
              if (STATION_MAP[id]) {
                if (id !== fromStopId) onChangeTo(id);
              }
            }}
          />
          <p className="mt-2 text-[11px] text-[#4B5563]">
            Interactive street map · Markers &amp; transfer hubs reflect sample BRTS, AMTS &amp; Metro data.
          </p>
        </aside>
      </div>
    </div>
  );
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  start: () => void;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}
