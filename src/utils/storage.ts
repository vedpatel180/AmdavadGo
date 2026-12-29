import type { Language, RecentSearch } from '../types/transit';

const KEYS = {
  lang: 'amdavad_transit_lang',
  theme: 'amdavad_transit_theme',
  recent: 'amdavad_transit_recent_searches',
  savedRoutes: 'amdavad_transit_saved_routes',
};

export function loadLanguage(): Language {
  try {
    const val = localStorage.getItem(KEYS.lang);
    if (val === 'gu' || val === 'hi' || val === 'en') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const val = localStorage.getItem(KEYS.theme);
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function loadRecentSearches(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(KEYS.recent);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x) => typeof x?.fromStopId === 'string' && typeof x?.toStopId === 'string').slice(0, 5);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveRecentSearch(fromStopId: string, toStopId: string): RecentSearch[] {
  const prev = loadRecentSearches();
  const next: RecentSearch[] = [
    { fromStopId, toStopId, timestamp: Date.now() },
    ...prev.filter((r) => !(r.fromStopId === fromStopId && r.toStopId === toStopId)),
  ].slice(0, 5);
  try {
    localStorage.setItem(KEYS.recent, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadSavedRouteKeys(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.savedRoutes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleSavedRouteKey(key: string): string[] {
  const prev = loadSavedRouteKeys();
  const next = prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev].slice(0, 12);
  try {
    localStorage.setItem(KEYS.savedRoutes, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
