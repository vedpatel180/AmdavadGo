import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { LocateFixed } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STATIONS, getStationName } from '../../data/nextbusSeed';
import type { Lang } from '../../types/nextbus';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const DEFAULT_CENTER = { lat: 23.032, lng: 72.572 };

interface RouteMapProps {
  lang: Lang;
  fromStopId: string | null;
  toStopId: string | null;
  selectedStopId?: string | null;
  isDark?: boolean;
  onSelectStop?: (stopId: string) => void;
}

interface RouteOverlaysProps {
  fromStopId: string | null;
  toStopId: string | null;
  isDark: boolean;
  userPos: { lat: number; lng: number } | null;
}

/** Draws BRTS Route 1 corridor + active trip segment polylines and fits viewport bounds cleanly. */
function RouteOverlays({ fromStopId, toStopId, isDark, userPos }: RouteOverlaysProps) {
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
        const bothCore = fromStop.order < 8 && toStop.order < 8;
        const segCoords = bothCore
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
          strokeColor: isDark ? '#F97316' : '#F28C28',
          strokeOpacity: bothCore ? 0.95 : 0,
          strokeWeight: 5,
          icons: bothCore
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
  }, [map, mapsLib, fromStopId, toStopId, isDark]);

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
  isDark = false,
  onSelectStop,
}: RouteMapProps) {
  const [askLocation, setAskLocation] = useState(false);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);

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

  if (!MAPS_API_KEY) {
    return (
      <div className="relative w-full h-full min-h-[280px] rounded-[8px] border border-[#D4D8D2] bg-white p-6 flex flex-col items-center justify-center text-center">
        <p className="text-[14px] font-bold text-[#12355B]">Google Maps key not configured</p>
        <p className="text-[12px] text-[#4B5563] mt-1 max-w-xs">
          Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to display the interactive Ahmedabad BRTS map.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[280px] rounded-[8px] overflow-hidden border border-[#D4D8D2] bg-[#E8ECEF]">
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
            isDark={isDark}
            userPos={userPos}
          />

          {STATIONS.map((st) => {
            const isFrom = st.id === fromStopId;
            const isTo = st.id === toStopId;
            const isSelected = st.id === selectedStopId;
            const isCore = st.order < 8;
            const size = isFrom || isTo ? 18 : isSelected ? 16 : isCore ? 11 : 8;
            const bg = isFrom
              ? isDark
                ? '#FAFAFA'
                : '#12355B'
              : isTo
                ? isDark
                  ? '#F97316'
                  : '#F28C28'
                : isCore
                  ? '#FFFFFF'
                  : '#FDBA74';
            const border = isFrom || isTo ? (isDark ? '#09090B' : '#FFFFFF') : '#12355B';

            return (
              <AdvancedMarker
                key={st.id}
                position={{ lat: st.lat, lng: st.lng }}
                title={getStationName(st, lang)}
                zIndex={isFrom || isTo ? 30 : isSelected ? 20 : isCore ? 10 : 1}
                onClick={() => onSelectStop?.(st.id)}
              >
                <div
                  style={{
                    width: `${size}px`,
                    height: `${size}px`,
                    borderRadius: '9999px',
                    backgroundColor: bg,
                    border: `${isFrom || isTo ? 3 : 1.5}px solid ${border}`,
                    boxShadow: isFrom || isTo ? '0 1px 4px rgba(0,0,0,0.45)' : 'none',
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
        </GoogleMap>
      </APIProvider>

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

      {locMsg && (
        <div className="absolute bottom-7 left-2.5 z-10 px-2.5 py-1.5 bg-white/95 border border-[#CBD0C8] rounded-[4px] text-[11px] font-medium text-[#1C1C1C]">
          {locMsg}
        </div>
      )}
    </div>
  );
}
