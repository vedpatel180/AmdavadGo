import L from 'leaflet';
import { Crosshair, Minus, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROUTES,
  SABARMATI_RIVER_PATH,
  SCHEMATIC_ROADS,
  STOPS,
  STOP_MAP,
  getStopDisplayName,
} from '../data/transitData';
import type {
  JourneyItinerary,
  Language,
  MapMode,
  NetworkType,
  Stop,
  TransitRoute,
} from '../types/transit';
import type { Translations } from '../utils/i18n';
import { getUpcomingDepartures } from '../utils/routing';
import { CrowdMeter } from './CrowdMeter';
import { RouteBadge } from './RouteBadge';

interface TransitMapProps {
  language: Language;
  theme: 'light' | 'dark';
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  activeItinerary: JourneyItinerary | null;
  highlightedRoute: TransitRoute | null;
  selectedStopId: string | null;
  onSelectStop: (stopId: string | null) => void;
  onPlanFromStop: (stopId: string) => void;
  onPlanToStop: (stopId: string) => void;
  nowDate: Date;
  t: Translations;
}

interface LiveBusPosition {
  id: string;
  routeCode: string;
  network: NetworkType;
  x: number;
  y: number;
  lat: number;
  lng: number;
}

function buildPolylinePoints(stopIds: string[]): string {
  return stopIds
    .map((id) => STOP_MAP[id])
    .filter((s): s is Stop => Boolean(s))
    .map((s) => `${s.x},${s.y}`)
    .join(' ');
}

function useAnimatedBuses(): LiveBusPosition[] {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 1200);
    return () => window.clearInterval(timer);
  }, []);

  return useMemo(() => {
    const featured = ['brts_1', 'brts_2', 'brts_3', 'brts_4', 'brts_7', 'amts_40', 'amts_52', 'amts_137', 'amts_58'];
    const buses: LiveBusPosition[] = [];

    for (const rId of featured) {
      const route = ROUTES.find((r) => r.id === rId);
      if (!route || route.stops.length < 2) continue;

      const segCount = route.stops.length - 1;
      const offsetSeed = rId.charCodeAt(rId.length - 1) * 0.19;
      const progress = ((tick * 0.045 + offsetSeed) % 1 + 1) % 1;
      const exact = progress * segCount;
      const i = Math.min(segCount - 1, Math.floor(exact));
      const frac = exact - i;

      const a = STOP_MAP[route.stops[i].stopId];
      const b = STOP_MAP[route.stops[i + 1].stopId];
      if (!a || !b) continue;

      buses.push({
        id: `bus_${rId}`,
        routeCode: route.code,
        network: route.network,
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        lat: a.lat + (b.lat - a.lat) * frac,
        lng: a.lng + (b.lng - a.lng) * frac,
      });
    }

    return buses;
  }, [tick]);
}

export function TransitMap({
  language,
  theme,
  mapMode,
  onChangeMapMode,
  activeItinerary,
  highlightedRoute,
  selectedStopId,
  onSelectStop,
  onPlanFromStop,
  onPlanToStop,
  nowDate,
  t,
}: TransitMapProps) {
  const buses = useAnimatedBuses();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Leaflet refs for Street mode
  const leafletContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Determine which stop IDs & segments are currently active
  const activeStopSet = useMemo(() => {
    const s = new Set<string>();
    if (activeItinerary) {
      activeItinerary.legs.forEach((leg) => leg.stopIds.forEach((id) => s.add(id)));
    } else if (highlightedRoute) {
      highlightedRoute.stops.forEach((st) => s.add(st.stopId));
    }
    return s;
  }, [activeItinerary, highlightedRoute]);

  const hasHighlight = Boolean(activeItinerary || highlightedRoute);

  const selectedStop = selectedStopId ? STOP_MAP[selectedStopId] : null;
  const popoverDepartures = useMemo(
    () => (selectedStopId ? getUpcomingDepartures(selectedStopId, nowDate).slice(0, 3) : []),
    [selectedStopId, nowDate],
  );

  // Initialize Leaflet map only when user switches to 'street' mode
  useEffect(() => {
    if (mapMode !== 'street' || !leafletContainerRef.current) return;

    if (!leafletMapRef.current) {
      const map = L.map(leafletContainerRef.current, {
        center: [23.032, 72.565],
        zoom: 12,
        zoomControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      leafletLayerGroupRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
    }

    const map = leafletMapRef.current;
    const group = leafletLayerGroupRef.current!;
    group.clearLayers();

    // Base routes
    for (const route of ROUTES) {
      const latlngs = route.stops
        .map((st) => STOP_MAP[st.stopId])
        .filter((s): s is Stop => Boolean(s))
        .map((s) => [s.lat, s.lng] as [number, number]);

      L.polyline(latlngs, {
        color: route.network === 'BRTS' ? '#B91C1C' : '#D97706',
        weight: hasHighlight ? 1.5 : route.network === 'BRTS' ? 3 : 2,
        opacity: hasHighlight ? 0.22 : route.network === 'BRTS' ? 0.65 : 0.45,
      }).addTo(group);
    }

    // Highlighted itinerary
    if (activeItinerary) {
      const bounds: [number, number][] = [];
      for (const leg of activeItinerary.legs) {
        const latlngs = leg.stopIds
          .map((id) => STOP_MAP[id])
          .filter((s): s is Stop => Boolean(s))
          .map((s) => {
            bounds.push([s.lat, s.lng]);
            return [s.lat, s.lng] as [number, number];
          });
        L.polyline(latlngs, {
          color: leg.type === 'BRTS' ? '#B91C1C' : leg.type === 'AMTS' ? '#D97706' : '#475569',
          weight: leg.type === 'WALK' ? 4 : 6,
          dashArray: leg.type === 'WALK' ? '6 6' : undefined,
          opacity: 0.95,
        }).addTo(group);
      }
      if (bounds.length >= 2) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      }
    } else if (highlightedRoute) {
      const latlngs = highlightedRoute.stops
        .map((st) => STOP_MAP[st.stopId])
        .filter((s): s is Stop => Boolean(s))
        .map((s) => [s.lat, s.lng] as [number, number]);
      L.polyline(latlngs, {
        color: highlightedRoute.color,
        weight: 6,
        opacity: 0.95,
      }).addTo(group);
      if (latlngs.length >= 2) {
        map.fitBounds(latlngs, { padding: [50, 50], maxZoom: 14 });
      }
    }

    // Stops
    for (const stop of STOPS) {
      const isActive = activeStopSet.has(stop.id) || stop.id === selectedStopId;
      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: isActive ? 7 : stop.isHub ? 5.5 : 4,
        fillColor: theme === 'dark' ? '#181A1E' : '#FFFFFF',
        color: isActive ? '#111315' : stop.networks.includes('BRTS') ? '#B91C1C' : '#D97706',
        weight: isActive ? 3 : 2,
        fillOpacity: 1,
      });
      marker.on('click', () => onSelectStop(stop.id));
      marker.bindTooltip(getStopDisplayName(stop, language), { direction: 'top', offset: [0, -6] });
      marker.addTo(group);
    }

    // Live buses
    for (const bus of buses) {
      L.circleMarker([bus.lat, bus.lng], {
        radius: 5,
        fillColor: bus.network === 'BRTS' ? '#B91C1C' : '#D97706',
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 1,
      }).addTo(group);
    }
  }, [mapMode, activeItinerary, highlightedRoute, selectedStopId, activeStopSet, buses, language, theme, onSelectStop, hasHighlight]);

  // Clean up Leaflet instance on unmount or mode switch back
  useEffect(() => {
    if (mapMode !== 'street' && leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
      leafletLayerGroupRef.current = null;
    }
  }, [mapMode]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  const handleZoomIn = () => {
    if (mapMode === 'street') leafletMapRef.current?.zoomIn();
    else setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))));
  };

  const handleZoomOut = () => {
    if (mapMode === 'street') leafletMapRef.current?.zoomOut();
    else setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))));
  };

  const handleResetView = () => {
    if (mapMode === 'street') leafletMapRef.current?.setView([23.032, 72.565], 12);
    else {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  };

  const crowdLabel = (level: 'low' | 'moderate' | 'packed') =>
    level === 'packed' ? t.crowdPacked : level === 'moderate' ? t.crowdModerate : t.crowdLow;

  return (
    <div
      data-testid="transit-map"
      className="relative w-full h-full overflow-hidden bg-[#ECEEF0] dark:bg-[#14161A] select-none"
    >
      {/* Top-right Map Mode Toggle + Zoom controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
        <div
          role="group"
          aria-label="Map display mode"
          className="inline-flex bg-white dark:bg-[#181A1E] border border-[#D4D7DC] dark:border-[#30343D] rounded-[4px] p-0.5"
        >
          <button
            type="button"
            aria-pressed={mapMode === 'schematic'}
            onClick={() => onChangeMapMode('schematic')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-[3px] whitespace-nowrap cursor-pointer ${
              mapMode === 'schematic'
                ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315]'
                : 'text-[#525866] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {t.schematic}
          </button>
          <button
            type="button"
            aria-pressed={mapMode === 'street'}
            onClick={() => onChangeMapMode('street')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-[3px] whitespace-nowrap cursor-pointer ${
              mapMode === 'street'
                ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315]'
                : 'text-[#525866] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {t.street}
          </button>
        </div>

        <div className="flex flex-col bg-white dark:bg-[#181A1E] border border-[#D4D7DC] dark:border-[#30343D] rounded-[4px] divide-y divide-[#E2E4E7] dark:divide-[#2A2D33]">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in map"
            className="h-8 w-8 inline-flex items-center justify-center text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out map"
            className="h-8 w-8 inline-flex items-center justify-center text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset map view"
            className="h-8 w-8 inline-flex items-center justify-center text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Top-left compact legend */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 bg-white/95 dark:bg-[#181A1E]/95 border border-[#D4D7DC] dark:border-[#30343D] rounded-[4px] text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB]">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-1 w-3.5 bg-[#B91C1C] inline-block" aria-hidden="true" />
          BRTS
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-1 w-3.5 bg-[#D97706] inline-block" aria-hidden="true" />
          AMTS
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#475569] inline-block" aria-hidden="true" />
          {t.walkTransfer}
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-[#15803D] inline-block" aria-hidden="true" />
          {t.liveBus}
        </span>
      </div>

      {/* Schematic Interactive Transit Map (default) */}
      {mapMode === 'schematic' && (
        <div
          className="w-full h-full cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button, g[data-stop]')) return;
            dragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              origX: pan.x,
              origY: pan.y,
            };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            setPan({
              x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
              y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
          }}
        >
          <svg
            viewBox="0 0 980 730"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              transition: dragRef.current.active ? 'none' : 'transform 180ms cubic-bezier(0.16,1,0.3,1)',
            }}
            role="img"
            aria-label="Ahmedabad BRTS and AMTS transit network map"
          >
            {/* Subtle civic grid */}
            <defs>
              <pattern id="civicGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke={theme === 'dark' ? '#1F2229' : '#E0E3E7'}
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="980" height="730" fill="url(#civicGrid)" />

            {/* Kankaria Lake subtle oval */}
            <ellipse
              cx="705"
              cy="536"
              rx="22"
              ry="16"
              fill={theme === 'dark' ? '#1B2C38' : '#CFE3F0'}
              stroke={theme === 'dark' ? '#253D4D' : '#B3CEE0'}
              strokeWidth="1"
            />

            {/* Sabarmati River */}
            <path
              d={SABARMATI_RIVER_PATH}
              fill="none"
              stroke={theme === 'dark' ? '#1C2F3E' : '#C8DFEE'}
              strokeWidth="30"
              strokeLinecap="round"
            />
            <text
              x="546"
              y="296"
              transform="rotate(-82 546 296)"
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.18em"
              fill={theme === 'dark' ? '#4F7794' : '#5882A0'}
            >
              SABARMATI RIVER
            </text>

            {/* Arterial Ring Roads */}
            {SCHEMATIC_ROADS.map((road) => (
              <path
                key={road.name}
                d={road.path}
                fill="none"
                stroke={theme === 'dark' ? '#262A32' : '#D9DDE2'}
                strokeWidth={road.name === 'SP Ring Rd' ? 1.5 : 2}
                strokeDasharray={road.name === 'SP Ring Rd' ? '6 5' : undefined}
              />
            ))}

            {/* Zone orientation captions */}
            <text
              x="120"
              y="88"
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.14em"
              fill={theme === 'dark' ? '#4B5563' : '#94A3B8'}
            >
              WEST · SG HIGHWAY
            </text>
            <text
              x="725"
              y="468"
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.14em"
              fill={theme === 'dark' ? '#4B5563' : '#94A3B8'}
            >
              EAST · OLD CITY
            </text>

            {/* Base AMTS & BRTS corridors */}
            {ROUTES.map((route) => {
              const pts = buildPolylinePoints(route.stops.map((s) => s.stopId));
              const isBRTS = route.network === 'BRTS';
              return (
                <polyline
                  key={route.id}
                  points={pts}
                  fill="none"
                  stroke={isBRTS ? '#B91C1C' : '#D97706'}
                  strokeWidth={isBRTS ? 3.5 : 2.2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeOpacity={hasHighlight ? 0.16 : isBRTS ? 0.72 : 0.48}
                />
              );
            })}

            {/* Highlighted Route (from Lines Explorer) */}
            {!activeItinerary && highlightedRoute && (
              <polyline
                points={buildPolylinePoints(highlightedRoute.stops.map((s) => s.stopId))}
                fill="none"
                stroke={highlightedRoute.color}
                strokeWidth="6.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Active Multimodal Itinerary Legs */}
            {activeItinerary &&
              activeItinerary.legs.map((leg, idx) => {
                const pts = buildPolylinePoints(leg.stopIds);
                const stroke =
                  leg.type === 'BRTS'
                    ? '#B91C1C'
                    : leg.type === 'AMTS'
                      ? '#D97706'
                      : theme === 'dark'
                        ? '#CBD5E1'
                        : '#475569';
                return (
                  <g key={idx}>
                    {leg.type !== 'WALK' && (
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={theme === 'dark' ? '#121315' : '#FFFFFF'}
                        strokeWidth="10"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}
                    <polyline
                      points={pts}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={leg.type === 'WALK' ? 4 : 6}
                      strokeDasharray={leg.type === 'WALK' ? '7 6' : undefined}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

            {/* Animated Live Bus Markers */}
            {buses.map((bus) => {
              const fill = bus.network === 'BRTS' ? '#B91C1C' : '#D97706';
              const isDim = hasHighlight && activeItinerary && !activeItinerary.legs.some((l) => l.routeCode === bus.routeCode && l.type === bus.network);
              return (
                <g
                  key={bus.id}
                  style={{
                    transform: `translate(${bus.x}px, ${bus.y}px)`,
                    transition: 'transform 1150ms linear',
                  }}
                  opacity={isDim ? 0.3 : 1}
                >
                  <rect
                    x="-12"
                    y="-8"
                    width="24"
                    height="16"
                    rx="2.5"
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#FFFFFF"
                  >
                    {bus.routeCode}
                  </text>
                </g>
              );
            })}

            {/* Clickable Stops */}
            {STOPS.map((stop) => {
              const isOrigin = activeItinerary?.fromStopId === stop.id;
              const isDest = activeItinerary?.toStopId === stop.id;
              const isOnPath = activeStopSet.has(stop.id);
              const isSelected = selectedStopId === stop.id;
              const dim = hasHighlight && !isOnPath && !isSelected;

              const strokeColor =
                isOrigin || isDest || isSelected
                  ? theme === 'dark'
                    ? '#F3F4F6'
                    : '#111315'
                  : stop.networks.includes('BRTS')
                    ? '#B91C1C'
                    : '#D97706';

              // Hand-tuned offsets for dense central junctions so labels never cross lines or Sabarmati River
              const customOffsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
                navrangpura: { dx: -10, dy: 14, anchor: 'end' },
                income_tax: { dx: 10, dy: -6, anchor: 'start' },
                rto: { dx: -10, dy: -6, anchor: 'end' },
                sabarmati: { dx: -10, dy: -4, anchor: 'end' },
                motera: { dx: 10, dy: 4, anchor: 'start' },
                kalupur: { dx: 10, dy: -6, anchor: 'start' },
                geeta_mandir: { dx: -11, dy: 4, anchor: 'end' },
                kankaria: { dx: -10, dy: 12, anchor: 'end' },
                maninagar: { dx: -12, dy: 4, anchor: 'end' },
                anjali: { dx: -10, dy: 4, anchor: 'end' },
                paldi: { dx: -10, dy: 4, anchor: 'end' },
                law_garden: { dx: 10, dy: 4, anchor: 'start' },
                nehrunagar: { dx: 10, dy: 12, anchor: 'start' },
                shivranjani: { dx: -10, dy: 13, anchor: 'end' },
                science_city: { dx: -10, dy: 4, anchor: 'end' },
                bopal: { dx: 10, dy: -10, anchor: 'start' },
                gift_city: { dx: -10, dy: 4, anchor: 'end' },
                naroda: { dx: -10, dy: -6, anchor: 'end' },
                ctm: { dx: 10, dy: 4, anchor: 'start' },
              };
              const preset = customOffsets[stop.id];
              const textAnchor = preset ? preset.anchor : stop.x >= 560 ? 'end' : 'start';
              const dx = preset ? preset.dx : stop.x >= 560 ? -10 : 10;
              const dy = preset ? preset.dy : 4;

              return (
                <g
                  key={stop.id}
                  data-stop={stop.id}
                  transform={`translate(${stop.x}, ${stop.y})`}
                  onClick={() => onSelectStop(stop.id)}
                  className="cursor-pointer"
                  opacity={dim ? 0.36 : 1}
                >
                  <circle r="14" fill="transparent" />
                  <circle
                    r={isOrigin || isDest ? 8.5 : isSelected ? 7.5 : stop.isHub ? 6 : 4.5}
                    fill={
                      isOrigin
                        ? '#B91C1C'
                        : isDest
                          ? '#15803D'
                          : theme === 'dark'
                            ? '#181A1E'
                            : '#FFFFFF'
                    }
                    stroke={isOrigin || isDest ? '#FFFFFF' : strokeColor}
                    strokeWidth={isOrigin || isDest || isSelected ? 2.5 : stop.isHub ? 2.2 : 1.8}
                  />
                  <text
                    x={dx}
                    y={dy}
                    textAnchor={textAnchor}
                    fontSize={isOrigin || isDest || isOnPath || stop.isHub ? '11' : '10'}
                    fontWeight={isOrigin || isDest || isOnPath || stop.isHub ? '700' : '500'}
                    fill={theme === 'dark' ? '#E5E7EB' : '#111315'}
                    paintOrder="stroke"
                    stroke={theme === 'dark' ? '#14161A' : '#ECEEF0'}
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  >
                    {language === 'en' ? stop.name.replace(' Railway Station', ' Stn').replace(' Cross Road', '') : getStopDisplayName(stop, language)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Real Leaflet OpenStreetMap Mode */}
      {mapMode === 'street' && (
        <div ref={leafletContainerRef} className="w-full h-full z-10" />
      )}

      {/* Floating Stop Departure Popover Card */}
      {selectedStop && (
        <div className="absolute bottom-4 left-3 right-3 sm:left-auto sm:right-3 sm:w-[300px] z-20 bg-white dark:bg-[#181A1E] border border-[#D4D7DC] dark:border-[#323640] rounded-[4px] shadow-md">
          <div className="px-3 py-2.5 border-b border-[#ECEDEF] dark:border-[#24272F] flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[#111315] dark:text-[#F3F4F6] truncate">
                {getStopDisplayName(selectedStop, language)}
              </div>
              <div className="text-[11px] text-[#525866] dark:text-[#9CA3AF] truncate">
                {selectedStop.landmark} · {selectedStop.zone}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectStop(null)}
              aria-label="Close stop card"
              className="h-6 w-6 inline-flex items-center justify-center text-[#6B7280] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="divide-y divide-[#ECEDEF] dark:divide-[#24272F]">
            {popoverDepartures.map((dep) => (
              <div
                key={`${dep.routeId}_${dep.platform}`}
                className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RouteBadge network={dep.network} code={dep.routeCode} size="sm" />
                    <span className="truncate font-medium text-[#111315] dark:text-[#F3F4F6]">
                      {dep.destination}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                    <span>{dep.platform}</span>
                    <span>·</span>
                    <CrowdMeter crowd={dep.crowd} localizedLabel={crowdLabel(dep.crowd.level)} compact />
                  </div>
                </div>
                <span className="font-mono font-bold tabular-nums text-[12px] text-[#15803D] dark:text-[#86EFAC] shrink-0">
                  {dep.etaMins}m
                </span>
              </div>
            ))}
          </div>

          <div className="p-2 border-t border-[#ECEDEF] dark:border-[#24272F] grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onPlanFromStop(selectedStop.id)}
              className="h-8 text-[11px] font-semibold rounded-[3px] border border-[#D4D7DC] dark:border-[#3A3F4A] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
            >
              {t.fromHere}
            </button>
            <button
              type="button"
              onClick={() => onPlanToStop(selectedStop.id)}
              className="h-8 text-[11px] font-semibold rounded-[3px] bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] hover:bg-[#272B33] cursor-pointer"
            >
              {t.toHere}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
