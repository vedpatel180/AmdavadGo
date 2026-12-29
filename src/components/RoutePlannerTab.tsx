import {
  AlertTriangle,
  ArrowUpDown,
  Bookmark,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  RefreshCw,
  ShieldCheck,
  SunMedium,
  Accessibility,
  Moon,
} from 'lucide-react';
import { useState } from 'react';
import { QUICK_PAIRS, STOP_MAP, getStopDisplayName } from '../data/transitData';
import type {
  JourneyItinerary,
  Language,
  RecentSearch,
  RoutingPreferences,
  RoutingSort,
} from '../types/transit';
import type { Translations } from '../utils/i18n';
import { CrowdMeter } from './CrowdMeter';
import { RouteBadge } from './RouteBadge';
import { StopCombobox } from './StopCombobox';

interface RoutePlannerTabProps {
  fromStopId: string;
  toStopId: string;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  onSwap: () => void;
  preferences: RoutingPreferences;
  onTogglePreference: (key: 'weatherSafe' | 'accessible' | 'safeNight') => void;
  onChangeSort: (sort: RoutingSort) => void;
  itineraries: JourneyItinerary[];
  selectedItineraryId: string | null;
  onSelectItinerary: (it: JourneyItinerary) => void;
  backupItinerary: JourneyItinerary | null;
  simulatedDelayMins: number;
  onToggleSimulateDelay: () => void;
  onApplyBackupRoute: () => void;
  usingBackupRoute: boolean;
  recentSearches: RecentSearch[];
  onApplyRecent: (from: string, to: string) => void;
  savedRouteKeys: string[];
  onToggleSaveRoute: (key: string) => void;
  onOpenScanner: () => void;
  language: Language;
  t: Translations;
}

export function RoutePlannerTab({
  fromStopId,
  toStopId,
  onChangeFrom,
  onChangeTo,
  onSwap,
  preferences,
  onTogglePreference,
  onChangeSort,
  itineraries,
  selectedItineraryId,
  onSelectItinerary,
  backupItinerary,
  simulatedDelayMins,
  onToggleSimulateDelay,
  onApplyBackupRoute,
  usingBackupRoute,
  recentSearches,
  onApplyRecent,
  savedRouteKeys,
  onToggleSaveRoute,
  onOpenScanner,
  language,
  t,
}: RoutePlannerTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeItinerary =
    itineraries.find((it) => it.id === selectedItineraryId) || itineraries[0] || null;
  const showTransferMonitor = Boolean(
    activeItinerary && (activeItinerary.transfers > 0 || usingBackupRoute),
  );
  const transferLeg = activeItinerary?.legs.find((l) => l.type !== 'WALK');
  const transferStop =
    transferLeg && transferLeg.toStopId !== activeItinerary?.toStopId
      ? STOP_MAP[transferLeg.toStopId]
      : null;
  const crowdLabel = (level: 'low' | 'moderate' | 'packed') =>
    level === 'packed' ? t.crowdPacked : level === 'moderate' ? t.crowdModerate : t.crowdLow;

  const isDelayRisk = simulatedDelayMins > 0 && !usingBackupRoute && activeItinerary && activeItinerary.transfers > 0;

  return (
    <div className="flex flex-col">
      {/* Search form box */}
      <div className="p-3.5 border-b border-[#E2E4E7] dark:border-[#2A2D33] bg-white dark:bg-[#181A1E]">
        <div className="relative flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <StopCombobox
                id="planner-from"
                label={t.fromLabel}
                value={fromStopId}
                onChange={onChangeFrom}
                placeholder={t.fromPlaceholder}
                language={language}
                markerColor="crimson"
                rightSlot={
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    aria-label={t.scanBoard}
                    title={t.scanBoard}
                    className="h-7 w-7 inline-flex items-center justify-center rounded-[3px] text-[#525866] dark:text-[#9CA3AF] hover:bg-[#E5E7EB] dark:hover:bg-[#323640] hover:text-[#111315] dark:hover:text-[#F3F4F6] transition-colors shrink-0 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                }
              />
            </div>
            <button
              type="button"
              onClick={onSwap}
              aria-label={t.swapStops}
              title={t.swapStops}
              className="h-11 w-9 inline-flex items-center justify-center rounded-[4px] border border-[#E2E4E7] dark:border-[#2F333C] bg-[#F9FAFB] dark:bg-[#1E2026] text-[#525866] dark:text-[#9CA3AF] hover:bg-[#ECEEF0] dark:hover:bg-[#2A2E37] hover:text-[#111315] dark:hover:text-[#F3F4F6] transition-colors shrink-0 cursor-pointer"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>

          <StopCombobox
            id="planner-to"
            label={t.toLabel}
            value={toStopId}
            onChange={onChangeTo}
            placeholder={t.toPlaceholder}
            language={language}
            markerColor="saffron"
          />
        </div>

        {/* Smart routing filter toggles */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Routing preferences">
          <button
            type="button"
            aria-pressed={preferences.weatherSafe}
            onClick={() => onTogglePreference('weatherSafe')}
            className={`h-7 inline-flex items-center gap-1 px-2 rounded-[3px] text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              preferences.weatherSafe
                ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                : 'bg-white dark:bg-[#202329] text-[#475569] dark:text-[#CBD5E1] border-[#E2E4E7] dark:border-[#323640] hover:border-[#9CA3AF]'
            }`}
          >
            <SunMedium className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t.weatherSafe}</span>
          </button>

          <button
            type="button"
            aria-pressed={preferences.accessible}
            onClick={() => onTogglePreference('accessible')}
            className={`h-7 inline-flex items-center gap-1 px-2 rounded-[3px] text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              preferences.accessible
                ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                : 'bg-white dark:bg-[#202329] text-[#475569] dark:text-[#CBD5E1] border-[#E2E4E7] dark:border-[#323640] hover:border-[#9CA3AF]'
            }`}
          >
            <Accessibility className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t.accessible}</span>
          </button>

          <button
            type="button"
            aria-pressed={preferences.safeNight}
            onClick={() => onTogglePreference('safeNight')}
            className={`h-7 inline-flex items-center gap-1 px-2 rounded-[3px] text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              preferences.safeNight
                ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                : 'bg-white dark:bg-[#202329] text-[#475569] dark:text-[#CBD5E1] border-[#E2E4E7] dark:border-[#323640] hover:border-[#9CA3AF]'
            }`}
          >
            <Moon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t.safeNight}</span>
          </button>
        </div>

        {/* Recent or quick corridors */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[10px] font-semibold text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
            {t.recentSearches}:
          </span>
          {(recentSearches.length > 0
            ? recentSearches.slice(0, 3).map((r) => ({
                from: r.fromStopId,
                to: r.toStopId,
                label: `${STOP_MAP[r.fromStopId]?.name.split(' ')[0] || r.fromStopId} → ${STOP_MAP[r.toStopId]?.name.split(' ')[0] || r.toStopId}`,
              }))
            : QUICK_PAIRS.slice(0, 3)
          ).map((pair) => (
            <button
              key={`${pair.from}_${pair.to}`}
              type="button"
              onClick={() => onApplyRecent(pair.from, pair.to)}
              className="text-[11px] text-[#374151] dark:text-[#D1D5DB] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {pair.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sort bar */}
      {itineraries.length > 0 && (
        <div className="flex items-center justify-between px-3.5 py-2 bg-[#F4F5F6] dark:bg-[#14161A] border-b border-[#E2E4E7] dark:border-[#2A2D33]">
          <span className="text-[11px] font-medium text-[#525866] dark:text-[#9CA3AF] tabular-nums">
            {itineraries.length} {t.routesFound}
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="Sort routes">
            {(
              [
                { value: 'fastest', label: t.sortFastest },
                { value: 'cheapest', label: t.sortCheapest },
                { value: 'least_walk', label: t.sortLeastWalk },
              ] as Array<{ value: RoutingSort; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={preferences.sort === opt.value}
                onClick={() => onChangeSort(opt.value)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[3px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  preferences.sort === opt.value
                    ? 'bg-white dark:bg-[#23262E] text-[#111315] dark:text-[#F3F4F6] border border-[#D4D7DC] dark:border-[#3A3F4A]'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Missed Connection Rescue Monitor */}
      {showTransferMonitor && (
        <div
          className={`px-3.5 py-2.5 border-b text-[12px] ${
            isDelayRisk
              ? 'bg-[#FFFBEB] dark:bg-[#282012] border-[#FDE68A] dark:border-[#55421D]'
              : usingBackupRoute
                ? 'bg-[#F0FDF4] dark:bg-[#11241A] border-[#BBF7D0] dark:border-[#1E4D31]'
                : 'bg-[#FAFAFB] dark:bg-[#16181C] border-[#E2E4E7] dark:border-[#2A2D33]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {isDelayRisk ? (
                <>
                  <div className="flex items-center gap-1.5 font-semibold text-[#92400E] dark:text-[#FCD34D]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.missedConnectionTitle}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#92400E]/90 dark:text-[#FDE68A]/90 leading-snug">
                    {transferLeg?.type} {transferLeg?.routeCode} +{simulatedDelayMins} {t.min} delay
                    {transferStop ? ` near ${getStopDisplayName(transferStop, language)}` : ''}.{' '}
                    {t.missedConnectionDesc}
                  </p>
                </>
              ) : usingBackupRoute ? (
                <div className="flex items-center gap-1.5 font-semibold text-[#15803D] dark:text-[#86EFAC]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.backupActive}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {t.monitorTransfer}
                    {transferStop ? ` · ${getStopDisplayName(transferStop, language)}` : ''}
                    {activeItinerary?.transferBufferMins
                      ? ` · ${activeItinerary.transferBufferMins} ${t.min} buffer`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleSimulateDelay}
              className="px-2 py-1 text-[10px] font-semibold rounded-[3px] border border-[#D4D7DC] dark:border-[#3E434E] bg-white dark:bg-[#22252C] text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#2B2F37] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {simulatedDelayMins > 0 ? t.resetDelay : t.simulateDelay}
            </button>
          </div>

          {isDelayRisk && backupItinerary && (
            <button
              type="button"
              onClick={onApplyBackupRoute}
              className="mt-2 w-full h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-[4px] bg-[#D97706] hover:bg-[#B45309] text-white text-[12px] font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {t.switchBackup} ({backupItinerary.totalDurationMins} {t.min} · ₹
                {backupItinerary.totalFare})
              </span>
            </button>
          )}
        </div>
      )}

      {/* Results list */}
      {itineraries.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F4F6]">
            {t.noRoutesFound}
          </p>
          <p className="mt-1 text-[12px] text-[#6B7280] dark:text-[#9CA3AF]">
            {t.selectDifferentStops}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E4E7] dark:divide-[#2A2D33]">
          {itineraries.map((it) => {
            const isSelected = activeItinerary?.id === it.id;
            const isExpanded = expandedId === it.id || (expandedId === null && isSelected);
            const saveKey = `${it.fromStopId}:${it.toStopId}:${it.legs.map((l) => l.routeCode || 'W').join('-')}`;
            const isSaved = savedRouteKeys.includes(saveKey);

            return (
              <div
                key={it.id}
                className={`transition-colors ${
                  isSelected
                    ? 'bg-white dark:bg-[#1B1E24]'
                    : 'bg-[#FAFAFB] dark:bg-[#15171B] hover:bg-white dark:hover:bg-[#191C21]'
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onSelectItinerary(it);
                    setExpandedId((prev) => (prev === it.id ? '' : it.id));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectItinerary(it);
                      setExpandedId((prev) => (prev === it.id ? '' : it.id));
                    }
                  }}
                  className="px-3.5 py-3 cursor-pointer"
                >
                  {/* Row 1: Duration, Fare, Tag */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                      <span className="font-mono text-[17px] font-bold tabular-nums tracking-tight text-[#111315] dark:text-[#F3F4F6]">
                        {it.totalDurationMins} <span className="text-[12px] font-medium">{t.min}</span>
                      </span>
                      <span className="text-[11px] text-[#525866] dark:text-[#9CA3AF] tabular-nums">
                        {t.arrives} {it.arrivalTimeLabel}
                      </span>
                      {it.tag && (
                        <span
                          className={`text-[11px] font-semibold ${
                            it.tag === 'Backup Route'
                              ? 'text-[#B45309] dark:text-[#FCD34D]'
                              : it.tag === 'Fastest'
                                ? 'text-[#15803D] dark:text-[#86EFAC]'
                                : 'text-[#475569] dark:text-[#CBD5E1]'
                          }`}
                        >
                          · {it.tag}
                        </span>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-[15px] font-bold tabular-nums text-[#111315] dark:text-[#F3F4F6]">
                        ₹{it.totalFare}
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[#15803D] dark:text-[#86EFAC]">
                        {t.janmitraCard} ₹{it.janmitraFare}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Route signage sequence */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {it.legs.map((leg, lIdx) => (
                      <div key={lIdx} className="inline-flex items-center gap-1.5">
                        {lIdx > 0 && (
                          <span className="text-[#9CA3AF] text-[11px]" aria-hidden="true">
                            ›
                          </span>
                        )}
                        {leg.type === 'WALK' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] font-mono tabular-nums">
                            <Footprints className="h-3 w-3" aria-hidden="true" />
                            {leg.durationMins}m
                          </span>
                        ) : (
                          <RouteBadge network={leg.type} code={leg.routeCode || ''} size="sm" />
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Row 3: Unboxed metadata + 3-dot crowd meter */}
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="font-mono tabular-nums text-[#15803D] dark:text-[#86EFAC] font-medium">
                        {t.departsIn} {it.departureInMins}m
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {it.transfers === 0
                          ? t.direct
                          : `${it.transfers} ${it.transfers === 1 ? t.transfer : t.transfers}`}
                      </span>
                      {it.totalWalkMins > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {it.totalWalkMins}m {t.walk.toLowerCase()}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <CrowdMeter
                        crowd={it.overallCrowd}
                        localizedLabel={crowdLabel(it.overallCrowd.level)}
                        compact
                      />
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                      )}
                    </div>
                  </div>

                  {/* Weather / Safety / Crowd inline hint */}
                  {(it.weatherNote || it.safetyScoreNote) && (
                    <div className="mt-1.5 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                      {it.weatherNote || it.safetyScoreNote}
                    </div>
                  )}
                </div>

                {/* Expanded vertical timeline connector */}
                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-[#ECEDEF] dark:border-[#24272F]">
                    <ol className="flex flex-col">
                      {it.legs.map((leg, lIdx) => {
                        const fromStop = STOP_MAP[leg.fromStopId];
                        const toStop = STOP_MAP[leg.toStopId];
                        const isWalk = leg.type === 'WALK';
                        const lineColor =
                          leg.type === 'BRTS'
                            ? 'border-[#B91C1C]'
                            : leg.type === 'AMTS'
                              ? 'border-[#D97706]'
                              : 'border-[#64748B] border-dashed';
                        const dotBg =
                          leg.type === 'BRTS'
                            ? 'bg-[#B91C1C]'
                            : leg.type === 'AMTS'
                              ? 'bg-[#D97706]'
                              : 'bg-[#64748B]';

                        return (
                          <li key={lIdx} className="relative flex gap-3 pb-3">
                            {/* Vertical connector column */}
                            <div className="flex flex-col items-center shrink-0 w-3 pt-1">
                              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotBg}`} />
                              <span
                                className={`flex-1 w-0 border-l-2 mt-1 -mb-3 ${lineColor}`}
                                aria-hidden="true"
                              />
                            </div>

                            {/* Leg details */}
                            <div className="flex-1 min-w-0 text-[12px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#111315] dark:text-[#F3F4F6] truncate">
                                  {fromStop ? getStopDisplayName(fromStop, language) : leg.fromStopId}
                                </span>
                                {leg.platform && (
                                  <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                                    {leg.platform}
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                                {isWalk ? (
                                  <span>
                                    {t.walk} {leg.distanceMeters}m · {leg.durationMins} {t.min}
                                    {leg.isShaded ? ' · Shaded path' : ''}
                                  </span>
                                ) : (
                                  <>
                                    <RouteBadge network={leg.type as 'BRTS' | 'AMTS'} code={leg.routeCode || ''} size="sm" />
                                    <span className="tabular-nums font-mono">
                                      {leg.durationMins} {t.min}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>{leg.isAC ? t.acCoach : t.nonAc}</span>
                                    {leg.isLowFloor && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{t.lowFloor}</span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums font-mono">
                                      {leg.stopIds.length - 1}{' '}
                                      {leg.stopIds.length - 1 === 1 ? 'stop' : 'stops'}
                                    </span>
                                  </>
                                )}
                              </div>

                              {!isWalk && leg.crowd && (
                                <div className="mt-1">
                                  <CrowdMeter
                                    crowd={leg.crowd}
                                    localizedLabel={crowdLabel(leg.crowd.level)}
                                    showNote
                                  />
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                      {/* Final destination row */}
                      {(() => {
                        const dest = STOP_MAP[it.toStopId];
                        return (
                          <li className="flex items-center gap-3 pt-0.5">
                            <div className="flex items-center justify-center shrink-0 w-3">
                              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D] ring-2 ring-white dark:ring-[#1B1E24]" />
                            </div>
                            <span className="text-[12px] font-bold text-[#111315] dark:text-[#F3F4F6] truncate">
                              {dest ? getStopDisplayName(dest, language) : it.toStopId}
                            </span>
                          </li>
                        );
                      })()}
                    </ol>

                    <div className="mt-2 pt-2 border-t border-[#ECEDEF] dark:border-[#24272F] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                        {t.cashFare}: ₹{it.totalFare} · {t.janmitraCard}: ₹{it.janmitraFare}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleSaveRoute(saveKey)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-[3px] text-[11px] font-medium border transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                            : 'bg-white dark:bg-[#22252C] text-[#374151] dark:text-[#D1D5DB] border-[#E2E4E7] dark:border-[#323640] hover:border-[#9CA3AF]'
                        }`}
                      >
                        <Bookmark className="h-3 w-3" aria-hidden="true" />
                        <span>{isSaved ? t.saved : t.saveRoute}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
