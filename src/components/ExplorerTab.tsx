import { ChevronDown, ChevronUp, MapPin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ROUTES, STOPS, STOP_MAP, getStopDisplayName } from '../data/transitData';
import type { Language, NetworkType, TransitRoute } from '../types/transit';
import type { Translations } from '../utils/i18n';
import { getUpcomingDepartures } from '../utils/routing';
import { CrowdMeter } from './CrowdMeter';
import { RouteBadge } from './RouteBadge';

interface ExplorerTabProps {
  language: Language;
  nowDate: Date;
  weatherSafe: boolean;
  selectedRouteId: string | null;
  onSelectRoute: (route: TransitRoute | null) => void;
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  onPlanFromStop: (stopId: string) => void;
  onPlanToStop: (stopId: string) => void;
  t: Translations;
}

export function ExplorerTab({
  language,
  nowDate,
  weatherSafe,
  selectedRouteId,
  onSelectRoute,
  selectedStopId,
  onSelectStop,
  onPlanFromStop,
  onPlanToStop,
  t,
}: ExplorerTabProps) {
  const [subView, setSubView] = useState<'routes' | 'stops'>('routes');
  const [networkFilter, setNetworkFilter] = useState<'ALL' | NetworkType>('ALL');
  const [query, setQuery] = useState('');

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROUTES.filter((r) => {
      if (networkFilter !== 'ALL' && r.network !== networkFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        `${r.network} ${r.code}`.toLowerCase().includes(q) ||
        r.stops.some((st) => STOP_MAP[st.stopId]?.name.toLowerCase().includes(q))
      );
    });
  }, [networkFilter, query]);

  const filteredStops = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STOPS.filter((s) => {
      if (networkFilter !== 'ALL' && !s.networks.includes(networkFilter)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nameGu.includes(query.trim()) ||
        s.nameHi.includes(query.trim()) ||
        s.landmark.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q)
      );
    });
  }, [networkFilter, query]);

  const activeStopId = selectedStopId && STOP_MAP[selectedStopId] ? selectedStopId : 'kalupur';
  const activeStop = STOP_MAP[activeStopId];
  const departures = useMemo(
    () => getUpcomingDepartures(activeStopId, nowDate, networkFilter, weatherSafe),
    [activeStopId, nowDate, networkFilter, weatherSafe],
  );

  const crowdLabel = (level: 'low' | 'moderate' | 'packed') =>
    level === 'packed' ? t.crowdPacked : level === 'moderate' ? t.crowdModerate : t.crowdLow;

  return (
    <div className="flex flex-col">
      {/* Search + filter bar */}
      <div className="p-3.5 bg-white dark:bg-[#181A1E] border-b border-[#E2E4E7] dark:border-[#2A2D33]">
        <div className="flex items-center gap-2 h-10 px-2.5 bg-[#F9FAFB] dark:bg-[#1E2026] border border-[#E2E4E7] dark:border-[#2F333C] rounded-[4px] focus-within:border-[#111315] dark:focus-within:border-[#9CA3AF]">
          <Search className="h-4 w-4 text-[#6B7280] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchLinesOrStops}
            aria-label={t.searchLinesOrStops}
            className="flex-1 min-w-0 bg-transparent text-[13px] text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#8E95A2] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[#6B7280] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          {/* Routes | Stops switch */}
          <div className="inline-flex bg-[#F4F5F6] dark:bg-[#22252B] p-0.5 rounded-[4px] border border-[#E2E4E7] dark:border-[#30343D]">
            <button
              type="button"
              aria-pressed={subView === 'routes'}
              onClick={() => setSubView('routes')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer ${
                subView === 'routes'
                  ? 'bg-white dark:bg-[#121315] text-[#111315] dark:text-[#F3F4F6]'
                  : 'text-[#525866] dark:text-[#9CA3AF]'
              }`}
            >
              {t.routes}
            </button>
            <button
              type="button"
              aria-pressed={subView === 'stops'}
              onClick={() => setSubView('stops')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer ${
                subView === 'stops'
                  ? 'bg-white dark:bg-[#121315] text-[#111315] dark:text-[#F3F4F6]'
                  : 'text-[#525866] dark:text-[#9CA3AF]'
              }`}
            >
              {t.stops}
            </button>
          </div>

          {/* All | BRTS | AMTS filter */}
          <div className="inline-flex items-center gap-1" role="group" aria-label="Filter by network">
            {(['ALL', 'BRTS', 'AMTS'] as const).map((net) => (
              <button
                key={net}
                type="button"
                aria-pressed={networkFilter === net}
                onClick={() => setNetworkFilter(net)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-[3px] border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  networkFilter === net
                    ? net === 'BRTS'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : net === 'AMTS'
                        ? 'bg-[#D97706] text-white border-[#D97706]'
                        : 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                    : 'bg-white dark:bg-[#202329] text-[#525866] dark:text-[#9CA3AF] border-[#E2E4E7] dark:border-[#323640]'
                }`}
              >
                {net === 'ALL' ? t.all : net}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Routes View */}
      {subView === 'routes' && (
        <div className="divide-y divide-[#E2E4E7] dark:divide-[#2A2D33]">
          {filteredRoutes.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12px] text-[#6B7280] dark:text-[#9CA3AF]">
              No matching routes. Try BRTS 1, 2, 3 or AMTS 40, 52, 137.
            </div>
          ) : (
            filteredRoutes.map((route) => {
              const isExpanded = selectedRouteId === route.id;
              return (
                <div key={route.id} className="bg-white dark:bg-[#181A1E]">
                  <button
                    type="button"
                    onClick={() => onSelectRoute(isExpanded ? null : route)}
                    className="w-full px-3.5 py-3 flex items-start justify-between gap-2 text-left hover:bg-[#F9FAFB] dark:hover:bg-[#1E2128] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <RouteBadge network={route.network} code={route.code} />
                        <span className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F4F6] truncate">
                          {route.name}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                        <span className="font-mono tabular-nums">
                          {t.every} {route.frequencyMinsPeak}m peak
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{route.isAC ? t.acCoach : t.nonAc}</span>
                        {route.isLowFloor && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{t.lowFloor}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          ₹{route.baseFare}–₹{route.maxFare}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 pt-0.5 text-[#6B7280]">
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 bg-[#FAFAFB] dark:bg-[#14161A] border-t border-[#ECEDEF] dark:border-[#24272F]">
                      <div className="flex items-center justify-between text-[11px] text-[#525866] dark:text-[#9CA3AF] mb-2 font-mono tabular-nums">
                        <span>
                          {t.firstBus}: {route.firstBus}
                        </span>
                        <span>
                          {t.lastBus}: {route.lastBus}
                        </span>
                      </div>
                      <ol className="flex flex-col">
                        {route.stops.map((st, idx) => {
                          const stop = STOP_MAP[st.stopId];
                          const dotColor = route.network === 'BRTS' ? 'bg-[#B91C1C]' : 'bg-[#D97706]';
                          const lineColor = route.network === 'BRTS' ? 'border-[#B91C1C]' : 'border-[#D97706]';
                          return (
                            <li key={st.stopId} className="flex items-stretch gap-3 text-[12px]">
                              <div className="flex flex-col items-center w-3 shrink-0">
                                <span
                                  className={`h-2 w-2 rounded-full mt-1.5 shrink-0 ${dotColor}`}
                                  aria-hidden="true"
                                />
                                {idx < route.stops.length - 1 && (
                                  <span
                                    className={`flex-1 w-0 border-l-2 ${lineColor} opacity-65 my-0.5`}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="flex-1 flex items-center justify-between gap-2 pb-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectStop(st.stopId);
                                    setSubView('stops');
                                  }}
                                  className="text-left min-w-0 hover:underline cursor-pointer"
                                >
                                  <span className="font-medium text-[#111315] dark:text-[#F3F4F6] block truncate">
                                    {stop ? getStopDisplayName(stop, language) : st.stopId}
                                  </span>
                                  <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                                    {t.platform} {st.platform} · {st.side}
                                  </span>
                                </button>
                                <span className="font-mono text-[11px] text-[#525866] dark:text-[#9CA3AF] tabular-nums shrink-0">
                                  +{st.minutesFromStart}m
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Stops & Live Departure Board View */}
      {subView === 'stops' && (
        <div className="flex flex-col">
          {/* Active stop live departure board */}
          {activeStop && (
            <div className="bg-white dark:bg-[#181A1E] border-b border-[#E2E4E7] dark:border-[#2A2D33]">
              <div className="px-3.5 py-3 border-b border-[#ECEDEF] dark:border-[#24272F]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F4F6] truncate">
                      {getStopDisplayName(activeStop, language)}
                    </h3>
                    <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF] truncate">
                      {activeStop.landmark} · {activeStop.zone}
                      {activeStop.hasShadedShelter ? ' · Shaded' : ''}
                      {activeStop.isAccessible ? ' · Step-free' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlanFromStop(activeStop.id)}
                      className="px-2 py-1 text-[10px] font-semibold rounded-[3px] border border-[#E2E4E7] dark:border-[#323640] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
                    >
                      {t.fromHere}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlanToStop(activeStop.id)}
                      className="px-2 py-1 text-[10px] font-semibold rounded-[3px] bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] hover:bg-[#272B33] cursor-pointer"
                    >
                      {t.toHere}
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-3.5 py-1.5 bg-[#F4F5F6] dark:bg-[#14161A] text-[10px] font-semibold text-[#525866] dark:text-[#9CA3AF] flex items-center justify-between border-b border-[#ECEDEF] dark:border-[#24272F]">
                <span>{t.upcomingArrivals}</span>
                <span className="font-mono">ETA</span>
              </div>

              <div className="divide-y divide-[#ECEDEF] dark:divide-[#24272F]">
                {departures.slice(0, 6).map((dep) => (
                  <div
                    key={`${dep.routeId}_${dep.platform}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <RouteBadge network={dep.network} code={dep.routeCode} size="sm" />
                        <span className="font-medium text-[#111315] dark:text-[#F3F4F6] truncate">
                          {language === 'gu'
                            ? dep.destinationGu
                            : language === 'hi'
                              ? dep.destinationHi
                              : dep.destination}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                        <span>
                          {t.platform} {dep.platform}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{dep.isAC ? t.acCoach : t.nonAc}</span>
                        <span aria-hidden="true">·</span>
                        <CrowdMeter
                          crowd={dep.crowd}
                          localizedLabel={crowdLabel(dep.crowd.level)}
                          compact
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono text-[14px] font-bold tabular-nums ${
                          dep.etaMins <= 2
                            ? 'text-[#15803D] dark:text-[#86EFAC]'
                            : 'text-[#111315] dark:text-[#F3F4F6]'
                        }`}
                      >
                        {dep.etaMins} {t.min}
                      </div>
                      <div className="font-mono text-[10px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                        next {dep.nextEtaMins}m
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All stops directory */}
          <div className="divide-y divide-[#E2E4E7] dark:divide-[#2A2D33]">
            {filteredStops.map((stop) => {
              const active = stop.id === activeStopId;
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => onSelectStop(stop.id)}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F4F5F6] dark:bg-[#23262E]'
                      : 'bg-white dark:bg-[#181A1E] hover:bg-[#F9FAFB] dark:hover:bg-[#1E2128]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#111315] dark:text-[#F3F4F6] truncate">
                        {getStopDisplayName(stop, language)}
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                        {stop.zone} · {stop.landmark}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] font-mono font-semibold shrink-0 flex items-center gap-1">
                    {stop.networks.includes('BRTS') && (
                      <span className="text-[#B91C1C] dark:text-[#FCA5A5]">BRTS</span>
                    )}
                    {stop.networks.length === 2 && <span className="text-[#9CA3AF]">/</span>}
                    {stop.networks.includes('AMTS') && (
                      <span className="text-[#D97706] dark:text-[#FCD34D]">AMTS</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
