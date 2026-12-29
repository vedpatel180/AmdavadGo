import L from 'leaflet';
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
import { METRO_ROUTES, METRO_STOP_META } from '../../data/metroData';
import { STATION_MAP, STATIONS, getStationName } from '../../data/nextbusSeed';
import { ROUTES as TRANSIT_ROUTES, STOP_MAP as TRANSIT_STOP_MAP } from '../../data/transitData';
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

function resolveCoord(stopId?: string | null, fallbackName?: string): { id: string; name: string; lat: number; lng: number } | null {
  if (stopId) {
    const s = STATION_MAP[stopId];
    if (s) return { id: s.id, name: s.name, lat: s.lat, lng: s.lng };
    const m = METRO_STOP_META[stopId];
    if (m) return { id: m.id, name: m.name, lat: m.lat, lng: m.lng };
    const t = TRANSIT_STOP_MAP[stopId];
    if (t) return { id: t.id, name: t.name, lat: t.lat, lng: t.lng };
  }
  if (fallbackName) {
    const key = fallbackName.toLowerCase().trim();
    const byStation = STATIONS.find((s) => s.name.toLowerCase() === key);
    if (byStation) return { id: byStation.id, name: byStation.name, lat: byStation.lat, lng: byStation.lng };
    const byMetro = Object.values(METRO_STOP_META).find((m) => m.name.toLowerCase() === key);
    if (byMetro) return byMetro;
  }
  return null;
}

function getLegWaypoints(
  fromStopId: string | undefined,
  toStopId: string | undefined,
  routeCode: string,
  network: string,
): Array<[number, number]> {
  if (!fromStopId || !toStopId) return [];
  if (network !== 'WALK') {
    const pool = [...METRO_ROUTES, ...TRANSIT_ROUTES];
    const cleanCode = routeCode.replace(/^(BRTS|AMTS|Metro)\s+/i, '').trim().toLowerCase();
    const routeMatch = pool.find((r) => r.code.toLowerCase() === cleanCode);
    if (routeMatch) {
      const idxA = routeMatch.stops.findIndex((s) => s.stopId === fromStopId);
      const idxB = routeMatch.stops.findIndex((s) => s.stopId === toStopId);
      if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
        const step = idxA <= idxB ? 1 : -1;
        const pts: Array<[number, number]> = [];
        for (let i = idxA; step > 0 ? i <= idxB : i >= idxB; i += step) {
          const c = resolveCoord(routeMatch.stops[i].stopId);
          if (c) pts.push([c.lat, c.lng]);
        }
        if (pts.length >= 2) return pts;
      }
    }
  }
  const a = resolveCoord(fromStopId);
  const b = resolveCoord(toStopId);
  if (a && b) return [[a.lat, a.lng], [b.lat, b.lng]];
  return [];
}

function buildBusMarkerIcon(bus: LiveBusTelemetry, isSelected: boolean, isDark: boolean): L.DivIcon {
  const pillBg = bus.isExpress ? (isDark ? '#F97316' : '#F28C28') : isDark ? '#FAFAFA' : '#12355B';
  const pillText = bus.isExpress ? (isDark ? '#09090B' : '#12355B') : isDark ? '#09090B' : '#FFFFFF';
  const borderColor = isSelected ? '#15803D' : isDark ? '#09090B' : '#FFFFFF';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', `BRTS ${bus.routeCode} live bus ${bus.directionLabel}`);
  btn.style.cssText = [
    `background:${pillBg}`,
    `color:${pillText}`,
    `border:${isSelected ? 2.5 : 2}px solid ${borderColor}`,
    isSelected
      ? 'box-shadow:0 0 0 4px rgba(21,128,61,0.35),0 2px 6px rgba(0,0,0,0.45)'
      : 'box-shadow:0 2px 6px rgba(0,0,0,0.4)',
    'border-radius:9999px',
    'padding:2px 7px',
    'font-size:10px',
    'font-weight:800',
    'font-family:"JetBrains Mono",monospace',
    'line-height:1.2',
    'white-space:nowrap',
    'display:inline-flex',
    'align-items:center',
    'gap:4px',
    'cursor:pointer',
    'transform:translate(-50%,-50%)',
  ].join(';');

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '10');
  svg.setAttribute('height', '10');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = `flex-shrink:0;transform:rotate(${Math.round(bus.headingDeg - 45)}deg);fill:currentColor;stroke:currentColor;stroke-width:2;stroke-linejoin:round;`;
  const poly = document.createElementNS(svgNS, 'polygon');
  poly.setAttribute('points', '3 11 22 2 13 21 11 13 3 11');
  svg.appendChild(poly);

  const code = document.createElement('span');
  code.textContent = bus.routeCode;
  btn.appendChild(svg);
  btn.appendChild(code);

  return L.divIcon({
    html: btn,
    className: 'amdavadgo-live-bus-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

/** Interactive CARTO Voyager / OpenStreetMap Leaflet map styled to match the clean Google Maps preview. */
function LeafletCorridorMap({
  lang,
  fromStopId,
  toStopId,
  selectedStopId,
  activeOption,
  isDark,
  buses,
  showLiveBuses,
  selectedBusId,
  userPos,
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
  userPos: { lat: number; lng: number } | null;
  onSelectStop?: (stopId: string) => void;
  onSelectBus: (busId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const busLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string>('');
  const lastBoundsRef = useRef<Array<[number, number]>>([]);

  // Initialize Leaflet map once with watermark-free Esri World Street Map (falls back to OSM on error)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      zoom: 12,
      zoomControl: false,
    });

    const esriTiles = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; OpenStreetMap contributors',
        maxZoom: 19,
      },
    );
    let fallbackAdded = false;
    esriTiles.on('tileerror', () => {
      if (fallbackAdded) return;
      fallbackAdded = true;
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
    });
    esriTiles.addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    busLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      if (lastBoundsRef.current.length >= 2) {
        map.fitBounds(lastBoundsRef.current, { padding: [56, 56], maxZoom: 13 });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      busLayerRef.current = null;
      userLayerRef.current = null;
      lastFitKeyRef.current = '';
      lastBoundsRef.current = [];
    };
  }, []);

  // Draw corridor, multi-modal legs, transfer hubs, and station markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Base BRTS Route 1 corridor
    const coreLatLngs = STATIONS.slice(0, 8).map((s) => [s.lat, s.lng] as [number, number]);
    L.polyline(coreLatLngs, {
      color: isDark ? '#71717A' : '#12355B',
      opacity: isDark ? 0.55 : 0.4,
      weight: 4,
    }).addTo(layer);

    const boundsPts: Array<[number, number]> = [];
    const fromStop = fromStopId ? resolveCoord(fromStopId) : null;
    const toStop = toStopId ? resolveCoord(toStopId) : null;
    const hasTransfers = Boolean(activeOption?.transferPoints?.length);

    // Active route polylines styled cleanly to match Google Maps RouteOverlays
    if (activeOption?.legs?.length) {
      for (const leg of activeOption.legs) {
        const pts = getLegWaypoints(leg.fromStopId, leg.toStopId, leg.routeCode, leg.network);
        if (pts.length >= 2) {
          pts.forEach((p) => boundsPts.push(p));
          const color = hasTransfers
            ? '#0F766E'
            : leg.network === 'METRO'
              ? '#0F766E'
              : leg.network === 'AMTS'
                ? '#D97706'
                : leg.network === 'WALK'
                  ? isDark
                    ? '#CBD5E1'
                    : '#475569'
                  : isDark
                    ? '#F97316'
                    : '#F28C28';
          L.polyline(pts, {
            color,
            weight: leg.network === 'WALK' ? 3.5 : 5,
            opacity: leg.network === 'WALK' ? 0.85 : 0.95,
            dashArray: leg.network === 'WALK' ? '6 6' : undefined,
          }).addTo(layer);
        }
      }
    } else if (fromStop && toStop) {
      const fMeta = STATION_MAP[fromStop.id];
      const tMeta = STATION_MAP[toStop.id];
      const segLatLngs =
        fMeta && tMeta && fMeta.order < 8 && tMeta.order < 8
          ? STATIONS.slice(Math.min(fMeta.order, tMeta.order), Math.max(fMeta.order, tMeta.order) + 1).map(
              (s) => [s.lat, s.lng] as [number, number],
            )
          : ([
              [fromStop.lat, fromStop.lng],
              [toStop.lat, toStop.lng],
            ] as Array<[number, number]>);
      segLatLngs.forEach((p) => boundsPts.push(p));
      L.polyline(segLatLngs, {
        color: isDark ? '#F97316' : '#F28C28',
        weight: 5,
        opacity: 0.95,
      }).addTo(layer);
    }

    // Resolve transfer points accurately by stopId first
    const transferMap = new Map<string, { name: string; lat: number; lng: number; instruction: string }>();
    if (activeOption?.transferPoints?.length) {
      for (const tp of activeOption.transferPoints) {
        const c = resolveCoord(tp.stopId, tp.stopName);
        if (c && !transferMap.has(c.id)) {
          transferMap.set(c.id, { name: c.name, lat: c.lat, lng: c.lng, instruction: tp.instruction });
        }
      }
    }

    // Station markers (hover-only tooltips matching Google Maps view cleanly without label clutter)
    const renderedIds = new Set<string>();
    for (const st of STATIONS) {
      renderedIds.add(st.id);
      const isFrom = st.id === fromStopId;
      const isTo = st.id === toStopId;
      const transferHit = transferMap.get(st.id);
      const isSelected = st.id === selectedStopId;
      const isCore = st.order < 8;

      const marker = L.circleMarker([st.lat, st.lng], {
        radius: isFrom || isTo ? 9 : transferHit ? 9 : isSelected ? 8 : isCore ? 5.5 : 4,
        fillColor: isFrom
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
                : '#FDBA74',
        color: isFrom || isTo || transferHit ? (isDark ? '#09090B' : '#FFFFFF') : '#12355B',
        weight: isFrom || isTo || transferHit ? 3 : 1.5,
        fillOpacity: 1,
      });

      const label = getStationName(st, lang);
      marker.bindTooltip(transferHit ? `Transfer: ${transferHit.instruction}` : label, {
        direction: 'top',
        offset: [0, -8],
      });
      marker.on('click', () => onSelectStop?.(st.id));
      marker.addTo(layer);
    }

    // Any Metro-only transfer hubs not in STATIONS
    for (const [id, tp] of transferMap.entries()) {
      if (renderedIds.has(id)) continue;
      const marker = L.circleMarker([tp.lat, tp.lng], {
        radius: 9,
        fillColor: '#0F766E',
        color: '#FFFFFF',
        weight: 3,
        fillOpacity: 1,
      });
      marker.bindTooltip(`Transfer: ${tp.name}`, {
        direction: 'top',
        offset: [0, -8],
      });
      marker.addTo(layer);
    }

    // Keep city-wide framing centered cleanly on the active route
    const fitKey = `${fromStopId || ''}|${toStopId || ''}|${activeOption?.tripId || ''}`;
    if (boundsPts.length >= 2) {
      lastBoundsRef.current = boundsPts;
      if (lastFitKeyRef.current !== fitKey) {
        lastFitKeyRef.current = fitKey;
        map.invalidateSize({ animate: false });
        map.fitBounds(boundsPts, { padding: [56, 56], maxZoom: 13 });
      }
    }
  }, [lang, fromStopId, toStopId, selectedStopId, activeOption, isDark, onSelectStop]);

  // Update live moving GPS bus pills independently so viewport is never reset on 2s ticks
  useEffect(() => {
    const layer = busLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showLiveBuses) return;

    for (const bus of buses) {
      const marker = L.marker([bus.lat, bus.lng], {
        icon: buildBusMarkerIcon(bus, bus.id === selectedBusId, isDark),
        zIndexOffset: bus.id === selectedBusId ? 500 : 200,
      });
      marker.bindTooltip(`BRTS ${bus.routeCode} · ${bus.directionLabel} · Next: ${bus.nextStopName}`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', () => onSelectBus(bus.id));
      marker.addTo(layer);
    }
  }, [buses, showLiveBuses, selectedBusId, isDark, onSelectBus]);

  // Update user location dot
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!userPos) return;

    L.circleMarker([userPos.lat, userPos.lng], {
      radius: 7,
      fillColor: '#15803D',
      color: '#FFFFFF',
      weight: 2.5,
      fillOpacity: 1,
    })
      .bindTooltip('Your location (not stored)', { direction: 'top', offset: [0, -8] })
      .addTo(layer);
    map.setView([userPos.lat, userPos.lng], 13);
  }, [userPos?.lat, userPos?.lng]);

  return (
    <div className="relative w-full h-full min-h-[280px]">
      <div
        ref={containerRef}
        className="relative w-full h-full min-h-[280px] z-0"
        aria-label="Ahmedabad interactive street route map with live bus GPS markers"
      />
      <div className="absolute bottom-7 right-2.5 z-[1100] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="h-9 w-9 rounded-full bg-white dark:bg-[#18181B] border border-[#CBD0C8] dark:border-[#323238] text-[#12355B] dark:text-[#FAFAFA] text-[16px] font-bold shadow-md hover:bg-[#F7F7F2] dark:hover:bg-[#27272A] inline-flex items-center justify-center cursor-pointer"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="h-9 w-9 rounded-full bg-white dark:bg-[#18181B] border border-[#CBD0C8] dark:border-[#323238] text-[#12355B] dark:text-[#FAFAFA] text-[16px] font-bold shadow-md hover:bg-[#F7F7F2] dark:hover:bg-[#27272A] inline-flex items-center justify-center cursor-pointer"
        >
          −
        </button>
      </div>
    </div>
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
      const match = resolveCoord(tp.stopId, tp.stopName);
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
        <LeafletCorridorMap
          lang={lang}
          fromStopId={fromStopId}
          toStopId={toStopId}
          selectedStopId={selectedStopId}
          activeOption={activeOption}
          isDark={isDark}
          buses={buses}
          showLiveBuses={showLiveBuses}
          selectedBusId={selectedBusId}
          userPos={userPos}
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
      <div className="absolute top-2.5 left-2.5 z-[1100] flex items-center gap-2">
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
      <div className="absolute top-2.5 right-2.5 z-[1100] flex flex-col items-end gap-2">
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
          className="absolute bottom-8 right-2.5 left-2.5 sm:left-auto sm:w-[272px] z-[1200] p-3 bg-white border border-[#D4D8D2] rounded-[8px] shadow-md text-[12px] space-y-2"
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
        <div className="absolute bottom-3 left-2.5 z-[1100] px-2.5 py-1.5 bg-white/95 border border-[#CBD0C8] rounded-[4px] text-[11px] font-medium text-[#1C1C1C] shadow-sm">
          {locMsg}
        </div>
      )}
    </div>
  );
}
