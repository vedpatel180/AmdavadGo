import { useEffect, useMemo, useRef, useState } from 'react';
import { createInitialSeedStore } from '../data/nextbusSeed';
import type { TimetableTrip } from '../types/nextbus';
import { computeLiveBusPositions, type LiveBusTelemetry } from '../utils/busGps';

interface UseLiveBusesResult {
  buses: LiveBusTelemetry[];
  sourceMode: 'server' | 'local';
  lastUpdatedAt: string | null;
}

interface GpsPayload {
  buses?: LiveBusTelemetry[];
  updatedAt?: string;
}

const DEFAULT_TIMETABLE = createInitialSeedStore().timetable;

/**
 * Subscribes to the server-authoritative /api/buses/stream SSE feed and seamlessly
 * falls back to local deterministic calculation if SSE is unavailable or buffered
 * on a published host, guaranteeing live bus GPS markers are always visible.
 */
export function useLiveBuses(enabled: boolean, timetable?: TimetableTrip[]): UseLiveBusesResult {
  const effectiveTimetable = useMemo(
    () => (timetable && timetable.length > 0 ? timetable : DEFAULT_TIMETABLE),
    [timetable],
  );

  // Seed initial buses synchronously so markers render immediately on first paint
  const [buses, setBuses] = useState<LiveBusTelemetry[]>(() =>
    enabled ? computeLiveBusPositions(effectiveTimetable, Date.now()) : [],
  );
  const [sourceMode, setSourceMode] = useState<'server' | 'local'>('local');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(() => new Date().toISOString());

  const prevRef = useRef<Map<string, { lat: number; lng: number }>>(new Map());
  const targetRef = useRef<LiveBusTelemetry[]>([]);
  const animStartRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastServerMsgMsRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let closed = false;
    let source: EventSource | null = null;

    const applyUpdate = (payload: GpsPayload, mode: 'server' | 'local') => {
      if (closed || !Array.isArray(payload.buses)) return;
      const incoming = payload.buses;
      setSourceMode(mode);
      setLastUpdatedAt(payload.updatedAt ?? new Date().toISOString());

      if (prefersReduced || prevRef.current.size === 0) {
        const nextMap = new Map<string, { lat: number; lng: number }>();
        for (const b of incoming) nextMap.set(b.id, { lat: b.lat, lng: b.lng });
        prevRef.current = nextMap;
        targetRef.current = incoming;
        setBuses(incoming);
        return;
      }

      const startPositions = new Map<string, { lat: number; lng: number }>();
      for (const b of targetRef.current) {
        const existing = prevRef.current.get(b.id);
        startPositions.set(b.id, existing ? { ...existing } : { lat: b.lat, lng: b.lng });
      }
      targetRef.current = incoming;
      animStartRef.current = performance.now();

      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

      const durationMs = 1850;
      const step = (now: number) => {
        if (closed) return;
        const t = Math.min(1, Math.max(0, (now - animStartRef.current) / durationMs));
        const interpolated = targetRef.current.map((bus) => {
          const from = startPositions.get(bus.id);
          if (!from) {
            prevRef.current.set(bus.id, { lat: bus.lat, lng: bus.lng });
            return bus;
          }
          const jump = Math.hypot(bus.lat - from.lat, bus.lng - from.lng);
          if (jump > 0.03) {
            prevRef.current.set(bus.id, { lat: bus.lat, lng: bus.lng });
            return bus;
          }
          const lat = from.lat + (bus.lat - from.lat) * t;
          const lng = from.lng + (bus.lng - from.lng) * t;
          prevRef.current.set(bus.id, { lat, lng });
          return { ...bus, lat, lng };
        });

        setBuses(interpolated);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(step);
    };

    // Paint current positions immediately when enabled or timetable changes
    applyUpdate(
      {
        buses: computeLiveBusPositions(effectiveTimetable, Date.now()),
        updatedAt: new Date().toISOString(),
      },
      'local',
    );

    // Fetch authoritative server snapshot
    fetch('/api/buses/live')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: GpsPayload | null) => {
        if (data && Array.isArray(data.buses) && data.buses.length > 0) {
          lastServerMsgMsRef.current = Date.now();
          applyUpdate(data, 'server');
        }
      })
      .catch(() => {
        // Resilient local fallback stays active
      });

    // Primary real-time SSE feed from Express backend
    if (typeof EventSource !== 'undefined') {
      source = new EventSource('/api/buses/stream');
      source.addEventListener('gps', (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent<string>).data) as GpsPayload;
          if (Array.isArray(parsed.buses) && parsed.buses.length > 0) {
            lastServerMsgMsRef.current = Date.now();
            applyUpdate(parsed, 'server');
          }
        } catch {
          // ignore malformed frame
        }
      });
      source.onerror = () => {
        fetch('/api/buses/live')
          .then((r) => (r.ok ? r.json() : null))
          .then((data: GpsPayload | null) => {
            if (!closed && data && Array.isArray(data.buses) && data.buses.length > 0) {
              lastServerMsgMsRef.current = Date.now();
              applyUpdate(data, 'server');
            } else if (!closed) {
              setSourceMode('local');
            }
          })
          .catch(() => {
            if (!closed) setSourceMode('local');
          });
      };
    }

    // Resilient publish fallback: keeps buses gliding smoothly if SSE is buffered/blocked
    const fallbackTimer = window.setInterval(() => {
      if (closed) return;
      if (Date.now() - lastServerMsgMsRef.current > 3500) {
        fetch('/api/buses/live')
          .then((r) => (r.ok ? r.json() : null))
          .then((data: GpsPayload | null) => {
            if (!closed && data && Array.isArray(data.buses) && data.buses.length > 0) {
              lastServerMsgMsRef.current = Date.now();
              applyUpdate(data, 'server');
              return;
            }
            if (!closed) {
              const now = Date.now();
              applyUpdate(
                {
                  buses: computeLiveBusPositions(effectiveTimetable, now),
                  updatedAt: new Date(now).toISOString(),
                },
                'local',
              );
            }
          })
          .catch(() => {
            if (!closed) {
              const now = Date.now();
              applyUpdate(
                {
                  buses: computeLiveBusPositions(effectiveTimetable, now),
                  updatedAt: new Date(now).toISOString(),
                },
                'local',
              );
            }
          });
      }
    }, 2000);

    return () => {
      closed = true;
      window.clearInterval(fallbackTimer);
      source?.close();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled, effectiveTimetable]);

  return { buses, sourceMode, lastUpdatedAt };
}
