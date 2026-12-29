import { STATIONS } from '../data/nextbusSeed';
import { ROUTES, STOPS } from '../data/transitData';
import type { Lang } from '../types/nextbus';
import type { VoiceMatchResult } from '../types/features';

interface SearchStopIndex {
  id: string;
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
}

const STOP_INDEX: SearchStopIndex[] = (() => {
  const map = new Map<string, SearchStopIndex>();
  for (const s of STATIONS) {
    map.set(s.id, {
      id: s.id,
      name: s.name,
      aliases: [
        s.name.toLowerCase(),
        s.nameHi.toLowerCase(),
        s.nameGu.toLowerCase(),
        s.landmark.toLowerCase(),
        s.id.replace(/_/g, ' '),
      ],
      lat: s.lat,
      lng: s.lng,
    });
  }
  for (const st of STOPS) {
    const existing = map.get(st.id);
    const extra = [
      st.name.toLowerCase(),
      st.nameGu.toLowerCase(),
      st.nameHi.toLowerCase(),
      st.landmark.toLowerCase(),
      st.id.replace(/_/g, ' '),
    ];
    if (existing) {
      existing.aliases.push(...extra);
    } else {
      map.set(st.id, {
        id: st.id,
        name: st.name,
        aliases: extra,
        lat: st.lat,
        lng: st.lng,
      });
    }
  }
  return Array.from(map.values());
})();

const NEAREST_PATTERNS = [
  /nearest/i,
  /closest/i,
  /near me/i,
  /nearby/i,
  /નજીક/i,
  /नजदीक/i,
  /पास/i,
];

const EXTRA_ALIASES: Record<string, string[]> = {
  maninagar: ['maninagar', 'મણિનગર', 'मणिनगर'],
  iskcon: ['sg highway', 's.g. highway', 's g highway', 'એસ.જી. હાઇવે', 'एसजी हाईवे', 'एस.जी. हाईवे', 'iskcon'],
  kalupur: ['railway', 'kalupur', 'કાલુપુર', 'कालूपुर', 'station'],
  nehrunagar: ['nehrunagar', 'nehru nagar', 'નેહરુનગર', 'नेहरूनगर'],
  rto: ['rto', 'આરટીઓ', 'आरटीओ'],
  geeta_mandir: ['geeta mandir', 'gita mandir', 'ગીતા મંદિર', 'गीता मंदिर'],
  bopal: ['bopal', 'બોપલ', 'बोपल'],
  naroda: ['naroda', 'નરોડા', 'नरोड़ा'],
  shivranjani: ['shivranjani', 'શિવરંજની', 'शिवरंजनी'],
  paldi: ['paldi', 'પાલડી', 'पालडी'],
  navrangpura: ['navrangpura', 'નવરંગપુરા', 'नवरंगपुरा'],
};

function findRoutesForStop(stopId: string, routeCode?: string) {
  const stopNameLower = STOP_INDEX.find((s) => s.id === stopId)?.name.toLowerCase() ?? '';
  const hits = ROUTES.filter((r) => {
    if (routeCode && r.code.toLowerCase() === routeCode.toLowerCase()) return true;
    return r.stops.some((rs) => {
      if (rs.stopId === stopId) return true;
      const meta = STOPS.find((st) => st.id === rs.stopId);
      return meta && stopNameLower && meta.name.toLowerCase().includes(stopNameLower.split(' ')[0]);
    });
  });

  if (hits.length === 0) {
    // Fall back to BRTS Route 1 trunk connector for stations along the 104-stop directory
    const trunk = ROUTES.find((r) => r.id === 'brts_1');
    if (trunk) {
      return [
        {
          id: trunk.id,
          network: trunk.network,
          code: trunk.code,
          name: trunk.name,
          frequencyMins: trunk.frequencyMinsPeak,
          fareRange: `₹${trunk.baseFare}–₹${trunk.maxFare}`,
          viaStops: trunk.stops.slice(0, 4).map((s) => STOPS.find((x) => x.id === s.stopId)?.name || s.stopId),
        },
      ];
    }
  }

  return hits.slice(0, 6).map((r) => ({
    id: r.id,
    network: r.network,
    code: r.code,
    name: r.name,
    frequencyMins: r.frequencyMinsPeak,
    fareRange: `₹${r.baseFare}–₹${r.maxFare}`,
    viaStops: r.stops.slice(0, 4).map((s) => STOPS.find((x) => x.id === s.stopId)?.name || s.stopId),
  }));
}

/** Detect script language automatically from spoken/typed text. */
export function detectVoiceLang(text: string, fallback: Lang): Lang {
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[a-zA-Z]/.test(text)) return 'en';
  return fallback;
}

/** Match Gujarati / Hindi / English bus queries strictly against existing BRTS + AMTS stops & routes. */
export function matchVoiceBusQuery(rawText: string, preferredLang: Lang = 'en'): VoiceMatchResult {
  const cleaned = rawText.trim();
  const lower = cleaned.toLowerCase();
  const lang = detectVoiceLang(cleaned, preferredLang);

  if (!cleaned) {
    return {
      rawText: '',
      lang,
      intent: 'unclear',
      matchingRoutes: [],
      suggestions: [
        { id: 'maninagar', name: 'Maninagar' },
        { id: 'nehrunagar', name: 'Nehrunagar' },
        { id: 'iskcon', name: 'ISKCON Cross Road' },
      ],
      spokenResponse:
        lang === 'gu'
          ? 'કૃપા કરીને તમારે ક્યાં જવું છે તે બોલો અથવા લખો.'
          : lang === 'hi'
            ? 'कृपया बताएं कि आप कहाँ जाना चाहते हैं।'
            : 'Please say or type where you want to go.',
    };
  }

  // 1) Nearest stop intent
  if (NEAREST_PATTERNS.some((re) => re.test(cleaned))) {
    return {
      rawText: cleaned,
      lang,
      intent: 'nearest_stop',
      matchingRoutes: [],
      suggestions: [],
      spokenResponse:
        lang === 'gu'
          ? 'તમારું નજીકનું બસ સ્ટેશન શોધવા માટે સ્થાન પરવાનગી આપો.'
          : lang === 'hi'
            ? 'नजदीकी बस स्टॉप खोजने के लिए स्थान की अनुमति दें।'
            : 'Finding the nearest bus stop using your location.',
    };
  }

  // 2) Direct route number match (e.g. "route 137", "bus 40", "BRTS 1")
  const routeNumMatch = /(?:bus|route|brts|amts|બસ|बस)\s*(\d{1,3})/i.exec(cleaned) || /^(\d{1,3})$/.exec(cleaned);
  if (routeNumMatch) {
    const code = routeNumMatch[1];
    const matching = ROUTES.filter((r) => r.code.toLowerCase() === code.toLowerCase());
    if (matching.length > 0) {
      return {
        rawText: cleaned,
        lang,
        intent: 'route_lookup',
        matchingRoutes: matching.map((r) => ({
          id: r.id,
          network: r.network,
          code: r.code,
          name: r.name,
          frequencyMins: r.frequencyMinsPeak,
          fareRange: `₹${r.baseFare}–₹${r.maxFare}`,
          viaStops: r.stops.slice(0, 4).map((s) => STOPS.find((x) => x.id === s.stopId)?.name || s.stopId),
        })),
        suggestions: [],
        spokenResponse:
          lang === 'gu'
            ? `${matching[0].network} ${matching[0].code} મળ્યો: ${matching[0].name}.`
            : lang === 'hi'
              ? `${matching[0].network} ${matching[0].code} मिला: ${matching[0].name}।`
              : `Found ${matching[0].network} route ${matching[0].code}: ${matching[0].name}.`,
      };
    }
  }

  // 3) Alias match (handles SG Highway, Maninagar, Kalupur, etc. in EN/HI/GU)
  for (const [stopId, aliases] of Object.entries(EXTRA_ALIASES)) {
    if (aliases.some((a) => lower.includes(a.toLowerCase()))) {
      const st = STOP_INDEX.find((s) => s.id === stopId);
      if (st) {
        const routes = findRoutesForStop(st.id);
        return {
          rawText: cleaned,
          lang,
          intent: 'destination',
          matchedStopId: st.id,
          matchedStopName: st.name,
          matchingRoutes: routes,
          suggestions: [],
          spokenResponse:
            lang === 'gu'
              ? `${st.name} માટે ${routes.length} બસ રૂટ મળ્યા.`
              : lang === 'hi'
                ? `${st.name} के लिए ${routes.length} बस रूट मिले।`
                : `Found ${routes.length} route${routes.length === 1 ? '' : 's'} going to ${st.name}.`,
        };
      }
    }
  }

  // 4) Substring / token scoring over all 104 BRTS stations + AMTS stops
  const tokens = lower.split(/[\s,।?.!]+/).filter((t) => t.length >= 2);
  const scored = STOP_INDEX.map((st) => {
    let score = 0;
    for (const al of st.aliases) {
      if (lower.includes(al) && al.length >= 3) score += 10;
      for (const tok of tokens) {
        if (al.includes(tok)) score += 2;
      }
    }
    return { st, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0 && scored[0].score >= 10) {
    const best = scored[0].st;
    const routes = findRoutesForStop(best.id);
    return {
      rawText: cleaned,
      lang,
      intent: 'destination',
      matchedStopId: best.id,
      matchedStopName: best.name,
      matchingRoutes: routes,
      suggestions: scored.slice(1, 4).map((x) => ({ id: x.st.id, name: x.st.name })),
      spokenResponse:
        lang === 'gu'
          ? `${best.name} માટે ${routes.length} બસ રૂટ ઉપલબ્ધ છે.`
          : lang === 'hi'
            ? `${best.name} के लिए ${routes.length} बस रूट उपलब्ध हैं।`
            : `Found ${routes.length} route${routes.length === 1 ? '' : 's'} to ${best.name}.`,
    };
  }

  const suggestions =
    scored.length > 0
      ? scored.slice(0, 4).map((x) => ({ id: x.st.id, name: x.st.name }))
      : [
          { id: 'maninagar', name: 'Maninagar' },
          { id: 'iskcon', name: 'ISKCON Cross Road' },
          { id: 'kalupur', name: 'Kalupur Railway Station' },
          { id: 'nehrunagar', name: 'Nehrunagar' },
        ];

  return {
    rawText: cleaned,
    lang,
    intent: 'unclear',
    matchingRoutes: [],
    suggestions,
    spokenResponse:
      lang === 'gu'
        ? 'માફ કરશો, સ્ટેશન સ્પષ્ટ ન થયું. નીચે આપેલા સૂચનોમાંથી પસંદ કરો.'
        : lang === 'hi'
          ? 'क्षमा करें, स्टेशन स्पष्ट नहीं हुआ। कृपया नीचे दिए गए सुझाव चुनें।'
          : "I couldn't match that destination clearly. Try one of the suggested stops.",
  };
}
