import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STATIONS, getStationName } from '../../data/nextbusSeed';
import type { Lang } from '../../types/nextbus';

interface RouteMapProps {
  lang: Lang;
  fromStopId: string | null;
  toStopId: string | null;
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
}

export function RouteMap({
  lang,
  fromStopId,
  toStopId,
  selectedStopId,
  onSelectStop,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  const [askLocation, setAskLocation] = useState(false);
  const [locMsg, setLocMsg] = useState<string | null>(null);

  // Create Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.032, 72.572],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Draw route & station markers whenever selection changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const coreCoords: [number, number][] = STATIONS.slice(0, 8).map((s) => [s.lat, s.lng]);
    L.polyline(coreCoords, {
      color: '#12355B',
      weight: 4,
      opacity: 0.4,
    }).addTo(group);

    // Highlight active trip segment in orange (works for any of the city-wide BRTS stations)
    if (fromStopId && toStopId) {
      const fromStop = STATIONS.find((s) => s.id === fromStopId);
      const toStop = STATIONS.find((s) => s.id === toStopId);
      if (fromStop && toStop) {
        const bothCore = fromStop.order < 8 && toStop.order < 8;
        const segCoords: [number, number][] = bothCore
          ? STATIONS.slice(Math.min(fromStop.order, toStop.order), Math.max(fromStop.order, toStop.order) + 1).map((s) => [s.lat, s.lng])
          : [
              [fromStop.lat, fromStop.lng],
              [toStop.lat, toStop.lng],
            ];
        L.polyline(segCoords, {
          color: '#F28C28',
          weight: 5,
          opacity: 0.95,
          dashArray: bothCore ? undefined : '8 6',
        }).addTo(group);
        map.fitBounds(segCoords, { padding: [48, 48], maxZoom: 14 });
      }
    }

    for (const st of STATIONS) {
      const isFrom = st.id === fromStopId;
      const isTo = st.id === toStopId;
      const isSelected = st.id === selectedStopId;
      const isCore = st.order < 8;

      const marker = L.circleMarker([st.lat, st.lng], {
        radius: isFrom || isTo ? 9 : isSelected ? 8 : isCore ? 5.5 : 4,
        fillColor: isFrom ? '#12355B' : isTo ? '#F28C28' : isCore ? '#FFFFFF' : '#FDBA74',
        color: isFrom || isTo ? '#FFFFFF' : '#12355B',
        weight: isFrom || isTo ? 3 : isCore ? 2 : 1.5,
        fillOpacity: isFrom || isTo ? 1 : isCore ? 0.95 : 0.78,
      });

      marker.bindTooltip(getStationName(st, lang), {
        direction: 'top',
        offset: [0, -8],
      });

      if (onSelectStop) {
        marker.on('click', () => onSelectStop(st.id));
      }
      marker.addTo(group);
    }
  }, [fromStopId, toStopId, selectedStopId, lang, onSelectStop]);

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
        if (mapRef.current) {
          if (userMarkerRef.current) userMarkerRef.current.remove();
          userMarkerRef.current = L.circleMarker([latitude, longitude], {
            radius: 7,
            fillColor: '#15803D',
            color: '#FFFFFF',
            weight: 2.5,
            fillOpacity: 1,
          })
            .bindTooltip('Your location (not stored)')
            .addTo(mapRef.current);
          mapRef.current.setView([latitude, longitude], 13);
        }
        // Find nearest station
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

  return (
    <div className="relative w-full h-full min-h-[280px] rounded-[8px] overflow-hidden border border-[#D4D8D2] bg-[#E8ECEF]">
      <div ref={containerRef} className="w-full h-full min-h-[280px] z-0" />

      {/* Privacy-gated location button */}
      <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col items-end gap-2">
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
        <div className="absolute bottom-7 left-2.5 z-[400] px-2.5 py-1.5 bg-white/95 border border-[#CBD0C8] rounded-[4px] text-[11px] font-medium text-[#1C1C1C]">
          {locMsg}
        </div>
      )}
    </div>
  );
}
