import { Accessibility, Check, Clock, Navigation, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { STATIONS, STATION_MAP, getStationName } from '../../data/nextbusSeed';
import type { CrowdReport, CrowdReportType, Lang, TimetableTrip } from '../../types/nextbus';
import { computeLeftBehindForecast, getNextStationDepartures } from '../../utils/nextbusEngine';
import type { NextBusStrings } from '../../utils/nextbusI18n';

interface StationsPageProps {
  lang: Lang;
  t: NextBusStrings;
  timetable: TimetableTrip[];
  crowdReports: CrowdReport[];
  selectedStationId: string;
  onSelectStation: (id: string) => void;
  onSubmitCrowdReport: (stationId: string, hourOfDay: number, outcome: CrowdReportType) => Promise<void>;
  onPlanFromStation: (stationId: string) => void;
}

export function StationsPage({
  lang,
  t,
  timetable,
  crowdReports,
  selectedStationId,
  onSelectStation,
  onSubmitCrowdReport,
  onPlanFromStation,
}: StationsPageProps) {
  const [refTime, setRefTime] = useState('08:55');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportSavedMsg, setReportSavedMsg] = useState<string | null>(null);

  const filteredStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return STATIONS;
    return STATIONS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nameHi.toLowerCase().includes(q) ||
        s.nameGu.toLowerCase().includes(q) ||
        s.landmark.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const station = STATION_MAP[selectedStationId] || STATIONS[0];
  const refHour = Math.min(23, Math.max(0, Number(refTime.split(':')[0] || 9)));

  const departures = useMemo(
    () => getNextStationDepartures(station.id, timetable, refTime, 6),
    [station.id, timetable, refTime],
  );

  const forecast = useMemo(
    () => computeLeftBehindForecast(station.id, refHour, crowdReports),
    [station.id, refHour, crowdReports],
  );

  const handleReport = async (outcome: CrowdReportType) => {
    setReportBusy(true);
    setReportSavedMsg(null);
    try {
      await onSubmitCrowdReport(station.id, refHour, outcome);
      setReportSavedMsg(`Saved anonymous report for ${getStationName(station, lang)} around ${refHour}:00.`);
    } finally {
      setReportBusy(false);
    }
  };

  const features = [
    { label: 'Wheelchair ramp', ok: station.hasRamp },
    { label: 'Elevator / lift', ok: station.hasElevator },
    { label: 'Step-free (no stairs-only bridge)', ok: !station.hasStairsOnlyBridge },
    { label: 'Tactile floor paving', ok: station.hasTactilePaving },
    { label: 'Shaded shelter', ok: station.hasShadedShelter },
    { label: 'Well-lit at night', ok: station.isWellLit },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 pb-8 space-y-4">
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[22px] font-bold text-[#12355B]">{t.stationsTitle}</h1>
          <span className="text-[12px] font-mono font-semibold text-[#4B5563]">
            {filteredStations.length} / {STATIONS.length} stations
          </span>
        </div>
        <p className="text-[13px] text-[#4B5563] mt-0.5">
          Search or select any Ahmedabad BRTS, AMTS, or Metro hub to check upcoming services, accessibility, and last-mile options.
        </p>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search station (e.g. ISKCON, Old High Court, Kalupur, Gota...)"
          aria-label="Search transit station"
          className="mt-3 w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px] text-[#1C1C1C] placeholder:text-[#6B7280]"
        />

        {/* Scrollable station selector */}
        <div className="mt-3 max-h-[210px] overflow-y-auto pr-1 flex flex-wrap gap-2">
          {filteredStations.map((s) => {
            const active = s.id === station.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSelectStation(s.id);
                  setReportSavedMsg(null);
                }}
                className={`min-h-[38px] px-3 rounded-[6px] border text-[13px] font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#12355B] text-white border-[#12355B]'
                    : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8] hover:border-[#12355B]'
                }`}
              >
                {getStationName(s, lang)}
              </button>
            );
          })}
          {filteredStations.length === 0 && (
            <p className="text-[13px] text-[#4B5563] py-2">No stations match “{searchQuery}”.</p>
          )}
        </div>
      </div>

      {/* Selected station details */}
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-bold text-[#12355B]">{getStationName(station, lang)}</h2>
            <p className="text-[13px] text-[#4B5563]">{station.landmark} · {station.walkFromEntranceMins} min entrance walk</p>
          </div>
          <button
            type="button"
            onClick={() => onPlanFromStation(station.id)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-[6px] bg-[#F28C28] text-[#1C1C1C] text-[13px] font-bold cursor-pointer"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            <span>Plan from here</span>
          </button>
        </div>

        {/* Left-Behind Forecast & 1-tap anonymous crowd report */}
        <div className="p-3.5 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#12355B]">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>{t.leftBehindTitle} ({refHour}:00)</span>
              </div>
              <p className="text-[12px] text-[#4B5563] mt-0.5">{forecast.note}</p>
            </div>
            <span
              className={`font-mono text-[15px] font-bold tabular-nums ${
                forecast.level === 'high'
                  ? 'text-[#B91C1C]'
                  : forecast.level === 'moderate'
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]'
              }`}
            >
              {forecast.labelKey ? t[forecast.labelKey] : forecast.label}
            </span>
          </div>

          <div className="border-t border-[#DCDFD9] pt-2.5">
            <p className="text-[12px] font-semibold text-[#1C1C1C] mb-2">{t.didYouBoard}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={reportBusy}
                onClick={() => handleReport('easy')}
                className="min-h-[44px] px-3 rounded-[6px] bg-white border border-[#15803D] text-[#15803D] font-semibold text-[13px] hover:bg-[#DCFCE7] cursor-pointer"
              >
                {t.reportEasy}
              </button>
              <button
                type="button"
                disabled={reportBusy}
                onClick={() => handleReport('standing')}
                className="min-h-[44px] px-3 rounded-[6px] bg-white border border-[#B45309] text-[#B45309] font-semibold text-[13px] hover:bg-[#FEF3C7] cursor-pointer"
              >
                {t.reportStanding}
              </button>
              <button
                type="button"
                disabled={reportBusy}
                onClick={() => handleReport('left_behind')}
                className="min-h-[44px] px-3 rounded-[6px] bg-white border border-[#B91C1C] text-[#B91C1C] font-semibold text-[13px] hover:bg-[#FEE2E2] cursor-pointer"
              >
                {t.reportLeftBehind}
              </button>
            </div>
            {reportSavedMsg && (
              <p className="mt-2 text-[12px] font-semibold text-[#15803D]">{reportSavedMsg}</p>
            )}
          </div>
        </div>

        {/* Next Buses */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-[15px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{t.nextBuses}</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-[12px] text-[#4B5563]">
              <span>Clock:</span>
              <input
                type="time"
                value={refTime}
                onChange={(e) => setRefTime(e.target.value)}
                className="min-h-[36px] px-2 rounded-[4px] border border-[#CBD0C8] font-mono text-[13px] text-[#1C1C1C] bg-white"
              />
            </label>
          </div>

          <div className="divide-y divide-[#E5E7E2] border border-[#E5E7E2] rounded-[6px]">
            {departures.length === 0 ? (
              <div className="p-3 text-[13px] text-[#4B5563]">No upcoming sample departures within 2 hours of {refTime}.</div>
            ) : (
              departures.map((d) => (
                <div key={d.tripId} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-[3px] font-mono text-[11px] font-bold ${
                          d.network === 'AMTS'
                            ? 'bg-[#F28C28] text-[#12355B]'
                            : d.network === 'METRO'
                              ? 'bg-[#0F766E] text-white'
                              : 'bg-[#12355B] text-white'
                        }`}
                      >
                        {d.network === 'METRO' ? `Metro ${d.routeCode}` : `${d.network} ${d.routeCode}`}
                      </span>
                      <span className="text-[14px] font-semibold text-[#1C1C1C]">{d.directionLabel}</span>
                    </div>
                    <div className="text-[12px] text-[#4B5563] mt-0.5">
                      {d.label} · {d.isAC ? 'AC' : 'Non-AC'} · {d.isLowFloor ? 'Low-floor' : 'Standard'}
                      {d.delayMins > 0 ? ` · +${d.delayMins}m delay (sim)` : ''}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-[16px] font-bold text-[#12355B]">{d.inMins} min</div>
                    <div className="text-[11px] text-[#4B5563]">{d.departsDisplay}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Accessibility & Last-Mile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-3.5 rounded-[6px] border border-[#E5E7E2] space-y-2">
            <h3 className="text-[14px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
              <Accessibility className="h-4 w-4" aria-hidden="true" />
              <span>{t.accessibility}</span>
            </h3>
            <p className="text-[12px] text-[#4B5563]">{station.accessibilityNote}</p>
            <ul className="space-y-1 text-[13px]">
              {features.map((f) => (
                <li key={f.label} className="flex items-center gap-2">
                  {f.ok ? (
                    <Check className="h-4 w-4 text-[#15803D] shrink-0" aria-hidden="true" />
                  ) : (
                    <X className="h-4 w-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                  )}
                  <span className={f.ok ? 'text-[#1C1C1C]' : 'text-[#7F1D1D] font-medium'}>{f.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-[6px] border border-[#E5E7E2] space-y-2">
            <h3 className="text-[14px] font-bold text-[#12355B]">{t.lastMile}</h3>
            <p className="text-[13px] text-[#1C1C1C] leading-relaxed">{station.lastMileNote}</p>
            <p className="text-[12px] font-mono font-semibold text-[#4B5563]">
              Sample auto fare: {station.lastMileAutoFare}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
