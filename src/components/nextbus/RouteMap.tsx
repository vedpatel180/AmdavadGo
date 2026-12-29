import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Bus, LocateFixed, Navigation, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STATIONS, getStationName } from '../../data/nextbusSeed';
import { useLiveBuses } from '../../hooks/useLiveBuses';
import type { BusOption, Lang, TimetableTrip } from '../../types/nextbus';
import type { LiveBusTelemetry } from '../../utils/busGps';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const DEFAULT_CENTER = { lat: 23.032, lng: 72.572 };

interface RouteMapProps {
  lang: Lang;
  fromStopId: string | null;
  toStopId: string | null;
  selectedStopId?: string | null;
  activeOption?: BusOption | null;
  timetable?: TimetableTrip[];
  isDark?: boolean;
  onSelectStop?: (stopId: string) => void;
}

/** Crisp coordinate-projected Ahmedabad BRTS map rendered only if Google Maps fails on a published domain. */
function FallbackCorridorMap({
  lang,
  fromStopId,
  toStopId,
  selectedStopId,
  activeOption,
  isDark,
  buses,
  showLiveBuses,
  selectedBusId,
  onSelectStop,
  onSelectBus,
}: {
  lang: Lang;
  fromStopId: string | null;
  toStopId: string | null;
  selectedStopId?: string | null;
  activeOption?: BusOption | null;
  isDark: boolean;
  buses: LiveBusTelemetry[];
  showLiveBuses: boolean;
  selectedBusId: string | null;
  onSelectStop?: (stopId: string) => void;
  onSelectBus: (busId: string) => void;
}) {
  const { project } = useMemo(() => {
    const lats = STATIONS.map((s) => s.lat);
    const lngs = STATIONS.map((s) => s.lng);
    const minLat = Math.min(...lats) - 0.012;
    const maxLat = Math.max(...lats) + 0.012;
    const minLng = Math.min(...lngs) - 0.015;
    const maxLng = Math.max(...lngs) + 0.015;
    const w = 800;
    const h = 520;
    return {
      project: (lat: number, lng: number) => ({
        x: ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * w,
        y: h - ((lat - minLat) / Math.max(0.001, maxLat - minLat)) * h,
      }),
    };
  }, []);

  const corePath = STATIONS.slice(0, 8)
    .map((s) => {
      const p = project(s.lat, s.lng);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const fromStop = fromStopId ? STATIONS.find((s) => s.id === fromStopId) : undefined;
  const toStop = toStopId ? STATIONS.find((s) => s.id === toStopId) : undefined;
  const transferStops = useMemo(() => {
    if (!activeOption?.transferPoints?.length) return [];
    const ids = new Set<string>();
    const list: typeof STATIONS = [];
    for (const tp of activeOption.transferPoints) {
      const match = STATIONS.find((s) => s.id === tp.stopId || s.name.toLowerCase().includes(tp.stopName.toLowerCase().split(' ')[0]));
      if (match && !ids.has(match.id)) {
        ids.add(match.id);
        list.push(match);
      }
    }
    return list;
  }, [activeOption]);

  const segPoints =
    fromStop && toStop
      ? (transferStops.length > 0
          ? [fromStop, ...transferStops, toStop]
          : fromStop.order < 8 && toStop.order < 8
            ? STATIONS.slice(
                Math.min(fromStop.order, toStop.order),
                Math.max(fromStop.order, toStop.order) + 1,
              )
            : [fromStop, toStop]
        )
          .map((s) => {
            const p = project(s.lat, s.lng);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  return (
    <svg
      viewBox="0 0 800 520"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Ahmedabad BRTS route map with live bus GPS markers"
      className="w-full h-full"
      style={{ backgroundColor: isDark ? '#0D0D10' : '#E8ECEF' }}
    >
      <defs>
        <pattern id="brtsFallbackGrid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke={isDark ? '#1A1A1F' : '#DCE2E7'}
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="800" height="520" fill="url(#brtsFallbackGrid)" />

      {/* Core BRTS Route 1 corridor */}
      <polyline
        points={corePath}
        fill="none"
        stroke={isDark ? '#71717A' : '#12355B'}
        strokeOpacity={0.55}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Active selected trip segment */}
      {segPoints && (
        <polyline
          points={segPoints}
          fill="none"
          stroke={isDark ? '#F97316' : '#F28C28'}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Station dots */}
      {STATIONS.map((st) => {
        const p = project(st.lat, st.lng);
        const isFrom = st.id === fromStopId;
        const isTo = st.id === toStopId;
        const isTransfer = transferStops.some((t) => t.id === st.id);
        const isSelected = st.id === selectedStopId;
        const isCore = st.order < 8;
        const r = isFrom || isTo ? 7.5 : isTransfer ? 7 : isSelected ? 6.5 : isCore ? 4.5 : 3;
        return (
          <g key={st.id} onClick={() => onSelectStop?.(st.id)} className="cursor-pointer">
            <title>{isTransfer ? `Transfer Hub: ${getStationName(st, lang)}` : getStationName(st, lang)}</title>
            <circle
              cx={p.x}
              cy={p.y}
              r={r}
              fill={
                isFrom
                  ? isDark
                    ? '#FAFAFA'
                    : '#12355B'
                  : isTo
                    ? isDark
                      ? '#F97316'
                      : '#F28C28'
                    : isTransfer
                      ? '#0F766E'
                      : isCore
                        ? '#FFFFFF'
                        : '#FDBA74'
              }
              stroke={isFrom || isTo || isTransfer ? (isDark ? '#09090B' : '#FFFFFF') : '#12355B'}
              strokeWidth={isFrom || isTo || isTransfer ? 2.5 : 1.5}
            />
            {(isFrom || isTo || isTransfer) && (
              <text
                x={p.x + 10}
                y={p.y + 4}
                fontSize="11"
                fontWeight="700"
                fill={isTransfer ? '#0F766E' : isDark ? '#FAFAFA' : '#12355B'}
                paintOrder="stroke"
                stroke={isDark ? '#0D0D10' : '#E8ECEF'}
                strokeWidth="3"
              >
                {isTransfer ? `⇄ ${getStationName(st, lang)}` : getStationName(st, lang)}
              </text>
            )}
          </g>
        );
      })}

      {/* Live GPS bus markers */}
      {showLiveBuses &&
        buses.map((bus) => {
          const p = project(bus.lat, bus.lng);
          const isSelected = bus.id === selectedBusId;
          const fill = bus.isExpress
            ? isDark
              ? '#F97316'
              : '#F28C28'
            : isDark
              ? '#FAFAFA'
              : '#12355B';
          const textFill = bus.isExpress
            ? isDark
              ? '#09090B'
              : '#12355B'
            : isDark
              ? '#09090B'
              : '#FFFFFF';
          return (
            <g
              key={bus.id}
              transform={`translate(${p.x}, ${p.y})`}
              onClick={() => onSelectBus(bus.id)}
              className="cursor-pointer"
            >
              <title>{`BRTS ${bus.routeCode} · ${bus.directionLabel} · Next: ${bus.nextStopName}`}</title>
              <rect
                x="-16"
                y="-10"
                width="32"
                height="20"
                rx="10"
                fill={fill}
                stroke={isSelected ? '#15803D' : isDark ? '#09090B' : '#FFFFFF'}
                strokeWidth={isSelected ? 3 : 2}
              />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
                fill={textFill}
              >
                {bus.routeCode}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

interface RouteOverlaysProps {
  fromStopId: string | null;
  toStopId: string | null;
  transferWaypoints: Array<{ lat: number; lng: number }>;
  isDark: boolean;
  userPos: { lat: number; lng: number } | null;
}

/** Draws BRTS Route 1 corridor + active trip segment polylines and fits viewport bounds cleanly. */
function RouteOverlays({ fromStopId, toStopId, transferWaypoints, isDark, userPos }: RouteOverlaysProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const corePolyRef = useRef<google.maps.Polyline | null>(null);
  const segPolyRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const coreCoords = STATIONS.slice(0, 8).map((s) => ({ lat: s.lat, lng: s.lng }));

    if (corePolyRef.current) {
      corePolyRef.current.setMap(null);
      corePolyRef.current = null;
    }
    if (segPolyRef.current) {
      segPolyRef.current.setMap(null);
      segPolyRef.current = null;
    }

    corePolyRef.current = new mapsLib.Polyline({
      path: coreCoords,
      strokeColor: isDark ? '#71717A' : '#12355B',
      strokeOpacity: isDark ? 0.55 : 0.4,
      strokeWeight: 4,
      map,
    });

    if (fromStopId && toStopId) {
      const fromStop = STATIONS.find((s) => s.id === fromStopId);
      const toStop = STATIONS.find((s) => s.id === toStopId);
      if (fromStop && toStop) {
        const bothCore = transferWaypoints.length === 0 && fromStop.order < 8 && toStop.order < 8;
        const segCoords =
          transferWaypoints.length > 0
            ? [{ lat: fromStop.lat, lng: fromStop.lng }, ...transferWaypoints, { lat: toStop.lat, lng: toStop.lng }]
            : bothCore
              ? STATIONS.slice(
                  Math.min(fromStop.order, toStop.order),
                  Math.max(fromStop.order, toStop.order) + 1,
                ).map((s) => ({ lat: s.lat, lng: s.lng }))
              : [
                  { lat: fromStop.lat, lng: fromStop.lng },
                  { lat: toStop.lat, lng: toStop.lng },
                ];

        segPolyRef.current = new mapsLib.Polyline({
          path: segCoords,
          strokeColor: transferWaypoints.length > 0 ? '#0F766E' : isDark ? '#F97316' : '#F28C28',
          strokeOpacity: bothCore || transferWaypoints.length > 0 ? 0.95 : 0,
          strokeWeight: 5,
          icons:
            bothCore || transferWaypoints.length > 0
              ? undefined
              : [
                  {
                    icon: {
                      path: 'M 0,-1 0,1',
                      strokeOpacity: 0.95,
                      strokeColor: isDark ? '#F97316' : '#F28C28',
                      scale: 3.5,
                    },
                    offset: '0',
                    repeat: '16px',
                  },
                ],
          map,
        });

        const bounds = new google.maps.LatLngBounds();
        for (const pt of segCoords) bounds.extend(pt);
        map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
      }
    }

    return () => {
      corePolyRef.current?.setMap(null);
      segPolyRef.current?.setMap(null);
      corePolyRef.current = null;
      segPolyRef.current = null;
    };
  }, [map, mapsLib, fromStopId, toStopId, transferWaypoints, isDark]);

  // Center on user location when explicitly granted
  useEffect(() => {
    if (!map || !userPos) return;
    map.panTo(userPos);
    map.setZoom(13);
  }, [map, userPos?.lat, userPos?.lng]);

  return null;
}

export function RouteMap({
  lang,
  fromStopId,
  toStopId,
  selectedStopId,
  activeOption,
  timetable,
  isDark = false,
  onSelectStop,
}: RouteMapProps) {
  const [askLocation, setAskLocation] = useState(false);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [showLiveBuses, setShowLiveBuses] = useState(true);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);

  const { buses, sourceMode } = useLiveBuses(showLiveBuses, timetable);
  const selectedBus = useMemo(
    () => (selectedBusId ? buses.find((b) => b.id === selectedBusId) ?? null : null),
    [buses, selectedBusId],
  );

  useEffect(() => {
    const win = window as unknown as { gm_authFailure?: () => void };
    const prev = win.gm_authFailure;
    win.gm_authFailure = () => {
      setMapsAuthFailed(true);
      prev?.();
    };
    return () => {
      win.gm_authFailure = prev;
    };
  }, []);

  const mapLanguage = useMemo(() => (lang === 'hi' ? 'hi' : lang === 'gu' ? 'gu' : 'en'), [lang]);

  const handleConfirmLocation = () => {
    setAskLocation(false);
    if (!navigator.geolocation) {
      setLocMsg('Location is not supported by this browser.');
      return;
    }
    setLocMsg('Checking nearest station...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserPos({ lat: latitude, lng: longitude });

        let best = STATIONS[0];
        let bestDist = Infinity;
        for (const s of STATIONS) {
          const d = Math.hypot(s.lat - latitude, s.lng - longitude);
          if (d < bestDist) {
            bestDist = d;
            best = s;
          }
        }
        setLocMsg(`Nearest stop: ${getStationName(best, lang)} (location not saved)`);
        if (onSelectStop) onSelectStop(best.id);
      },
      () => {
        setLocMsg('Location permission declined. You can pick any station manually.');
      },
      { timeout: 6000 },
    );
  };

  const transferNodes = useMemo(() => {
    if (!activeOption?.transferPoints?.length) return [];
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; lat: number; lng: number; instruction: string }> = [];
    for (const tp of activeOption.transferPoints) {
      const match = STATIONS.find(
        (s) => s.id === tp.stopId || s.name.toLowerCase().includes(tp.stopName.toLowerCase().split(' ')[0]),
      );
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        list.push({ id: match.id, name: match.name, lat: match.lat, lng: match.lng, instruction: tp.instruction });
      }
    }
    return list;
  }, [activeOption]);

  const useFallbackMap = !MAPS_API_KEY || mapsAuthFailed;

  return (
    <div className="relative w-full h-full min-h-[280px] rounded-[8px] overflow-hidden border border-[#D4D8D2] bg-[#E8ECEF]">
      {useFallbackMap ? (
        <FallbackCorridorMap
          lang={lang}
          fromStopId={fromStopId}
          toStopId={toStopId}
          selectedStopId={selectedStopId}
          activeOption={activeOption}
          isDark={isDark}
          buses={buses}
          showLiveBuses={showLiveBuses}
          selectedBusId={selectedBusId}
          onSelectStop={onSelectStop}
          onSelectBus={(id) => setSelectedBusId((prev) => (prev === id ? null : id))}
        />
      ) : (
      <APIProvider apiKey={MAPS_API_KEY} language={mapLanguage} region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={12}
          colorScheme={isDark ? ColorScheme.DARK : ColorScheme.LIGHT}
          gestureHandling="greedy"
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          className="w-full h-full"
        >
          <RouteOverlays
            fromStopId={fromStopId}
            toStopId={toStopId}
            transferWaypoints={transferNodes.map((t) => ({ lat: t.lat, lng: t.lng }))}
            isDark={isDark}
            userPos={userPos}
          />

          {STATIONS.map((st) => {
            const isFrom = st.id === fromStopId;
            const isTo = st.id === toStopId;
            const transferHit = transferNodes.find((t) => t.id === st.id);
            const isSelected = st.id === selectedStopId;
            const isCore = st.order < 8;
            const size = isFrom || isTo ? 18 : transferHit ? 18 : isSelected ? 16 : isCore ? 11 : 8;
            const bg = isFrom
              ? isDark
                ? '#FAFAFA'
                : '#12355B'
              : isTo
                ? isDark
                  ? '#F97316'
                  : '#F28C28'
                : transferHit
                  ? '#0F766E'
                  : isCore
                    ? '#FFFFFF'
                    : '#FDBA74';
            const border = isFrom || isTo || transferHit ? (isDark ? '#09090B' : '#FFFFFF') : '#12355B';

            return (
              <AdvancedMarker
                key={st.id}
                position={{ lat: st.lat, lng: st.lng }}
                title={transferHit ? `Transfer: ${transferHit.instruction}` : getStationName(st, lang)}
                zIndex={isFrom || isTo ? 30 : transferHit ? 28 : isSelected ? 20 : isCore ? 10 : 1}
                onClick={() => onSelectStop?.(st.id)}
              >
                <div
                  style={{
                    width: `${size}px`,
                    height: `${size}px`,
                    borderRadius: '9999px',
                    backgroundColor: bg,
                    border: `${isFrom || isTo || transferHit ? 3 : 1.5}px solid ${border}`,
                    boxShadow: isFrom || isTo || transferHit ? '0 1px 4px rgba(0,0,0,0.45)' : 'none',
                    cursor: 'pointer',
                  }}
                />
              </AdvancedMarker>
            );
          })}

          {userPos && (
            <AdvancedMarker position={userPos} title="Your location (not stored)" zIndex={40}>
              <div
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '9999px',
                  backgroundColor: '#15803D',
                  border: '2.5px solid #FFFFFF',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
                }}
              />
            </AdvancedMarker>
          )}

          {showLiveBuses &&
            buses.map((bus) => {
              const isSelected = bus.id === selectedBusId;
              const pillBg = bus.isExpress
                ? isDark
                  ? '#F97316'
                  : '#F28C28'
                : isDark
                  ? '#FAFAFA'
                  : '#12355B';
              const pillText = bus.isExpress
                ? isDark
                  ? '#09090B'
                  : '#12355B'
                : isDark
                  ? '#09090B'
                  : '#FFFFFF';
              const borderColor = isSelected ? '#15803D' : isDark ? '#09090B' : '#FFFFFF';

              return (
                <AdvancedMarker
                  key={bus.id}
                  position={{ lat: bus.lat, lng: bus.lng }}
                  title={`BRTS ${bus.routeCode} · ${bus.directionLabel} · Next: ${bus.nextStopName} (~${bus.etaMins}m) · Simulated GPS`}
                  zIndex={isSelected ? 55 : 45}
                >
                  <button
                    type="button"
                    aria-label={`BRTS ${bus.routeCode} live bus ${bus.directionLabel}`}
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBusId((prev) => (prev === bus.id ? null : bus.id));
                    }}
                    className="inline-flex items-center gap-1 cursor-pointer focus:outline-none"
                    style={{
                      backgroundColor: pillBg,
                      color: pillText,
                      border: `${isSelected ? 2.5 : 2}px solid ${borderColor}`,
                      boxShadow: isSelected
                        ? '0 0 0 4px rgba(21,128,61,0.35), 0 2px 6px rgba(0,0,0,0.45)'
                        : '0 2px 6px rgba(0,0,0,0.4)',
                      borderRadius: '9999px',
                      padding: '2px 7px',
                      fontSize: '10px',
                      fontWeight: 800,
                      fontFamily: 'JetBrains Mono, monospace',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Navigation
                      className="h-2.5 w-2.5 shrink-0"
                      style={{
                        transform: `rotate(${bus.headingDeg - 45}deg)`,
                        fill: 'currentColor',
                      }}
                      aria-hidden="true"
                    />
                    <span>{bus.routeCode}</span>
                  </button>
                </AdvancedMarker>
              );
            })}
        </GoogleMap>
      </APIProvider>
      )}

      {/* Top-left Live GPS toggle */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-2">
        <button
          type="button"
          aria-pressed={showLiveBuses}
          onClick={() => {
            setShowLiveBuses((prev) => !prev);
            if (showLiveBuses) setSelectedBusId(null);
          }}
          className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 rounded-[6px] border text-[12px] font-semibold shadow-sm cursor-pointer transition-colors ${
            showLiveBuses
              ? 'bg-white border-[#12355B] text-[#12355B]'
              : 'bg-white/95 border-[#CBD0C8] text-[#4B5563]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              !showLiveBuses
                ? 'bg-[#9CA3AF]'
                : sourceMode === 'server'
                  ? 'bg-[#15803D]'
                  : 'bg-[#F28C28]'
            }`}
            aria-hidden="true"
          />
          <Bus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            Live GPS{showLiveBuses && buses.length > 0 ? ` · ${buses.length}` : ''}
          </span>
        </button>
      </div>

      {/* Privacy-gated location button */}
      <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setAskLocation(true)}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-[6px] bg-white border border-[#CBD0C8] text-[#12355B] text-[12px] font-semibold shadow-sm hover:bg-[#F7F7F2] cursor-pointer"
        >
          <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Near me</span>
        </button>

        {askLocation && (
          <div className="w-[240px] p-3 bg-white border border-[#12355B] rounded-[6px] shadow-md text-[12px]">
            <p className="font-semibold text-[#12355B]">Use your location?</p>
            <p className="mt-1 text-[#4B5563] leading-snug">
              AmdavadGo uses your location only in your browser to highlight the closest stop. Nothing is stored.
            </p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={handleConfirmLocation}
                className="flex-1 min-h-[36px] rounded-[4px] bg-[#12355B] text-white font-semibold cursor-pointer"
              >
                Allow
              </button>
              <button
                type="button"
                onClick={() => setAskLocation(false)}
                className="flex-1 min-h-[36px] rounded-[4px] border border-[#CBD0C8] text-[#1C1C1C] font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selected live bus telemetry popover */}
      {selectedBus && (
        <div
          role="dialog"
          aria-label={`BRTS ${selectedBus.routeCode} live tracking details`}
          className="absolute bottom-8 right-2.5 left-2.5 sm:left-auto sm:w-[272px] z-20 p-3 bg-white border border-[#D4D8D2] rounded-[8px] shadow-md text-[12px] space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-[4px] bg-[#12355B] text-white font-mono text-[11px] font-bold shrink-0">
                BRTS {selectedBus.routeCode}
              </span>
              <span className="font-bold text-[#12355B] truncate">{selectedBus.label}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBusId(null)}
              aria-label="Close bus details"
              className="h-6 w-6 inline-flex items-center justify-center rounded text-[#4B5563] hover:bg-[#F7F7F2] cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#4B5563]">
            <Navigation
              className="h-3.5 w-3.5 text-[#12355B] shrink-0"
              style={{ transform: `rotate(${selectedBus.headingDeg - 45}deg)` }}
              aria-hidden="true"
            />
            <span className="truncate">{selectedBus.directionLabel}</span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-[#E5E7E2] font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-[#4B5563]">Next stop</div>
              <div className="text-[11px] font-bold text-[#1C1C1C] truncate" title={selectedBus.nextStopName}>
                {selectedBus.nextStopName}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-[#4B5563]">ETA</div>
              <div className="text-[12px] font-bold text-[#15803D]">~{selectedBus.etaMins} min</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-[#4B5563]">Speed</div>
              <div className="text-[12px] font-bold text-[#1C1C1C]">{selectedBus.speedKmh} km/h</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#525866] font-mono pt-1 border-t border-[#E5E7E2]">
            <span>
              {selectedBus.lat.toFixed(4)}, {selectedBus.lng.toFixed(4)}
            </span>
            <span className={selectedBus.delayMins > 0 ? 'text-[#B45309] font-semibold' : 'text-[#15803D] font-semibold'}>
              {selectedBus.delayMins > 0 ? `+${selectedBus.delayMins}m delay` : 'On time'}
            </span>
          </div>
          <p className="text-[10px] text-[#6B7280] leading-tight">
            Simulated live GPS from sample BRTS timetable · {selectedBus.isAC ? 'AC coach' : 'Non-AC'}
          </p>
        </div>
      )}

      {locMsg && !selectedBus && (
        <div className="absolute bottom-7 left-2.5 z-10 px-2.5 py-1.5 bg-white/95 border border-[#CBD0C8] rounded-[4px] text-[11px] font-medium text-[#1C1C1C]">
          {locMsg}
        </div>
      )}
    </div>
  );
}
