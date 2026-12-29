import { Bus, Mic, MicOff, Navigation, RotateCcw, Search, Volume2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { VoiceMatchResult } from '../../types/features';
import type { Lang } from '../../types/nextbus';
import { matchVoiceBusQuery } from '../../utils/voiceSearch';

interface VoiceSearchPageProps {
  lang: Lang;
  onSelectDestination: (stopId: string) => void;
}

const EXAMPLES: Record<Lang, string[]> = {
  en: ['I want to go to Maninagar', 'Show buses going to SG Highway', 'Find the nearest bus stop'],
  hi: ['मुझे मणिनगर जाना है।', 'एसजी हाईवे जाने वाली बस बताओ।', 'नजदीकी बस स्टॉप दिखाओ।'],
  gu: ['મારે મણિનગર જવું છે.', 'મને એસ.જી. હાઇવે જવું છે.', 'નજીકનું બસ સ્ટેન્ડ બતાવો.'],
};

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function VoiceSearchPage({ lang, onSelectDestination }: VoiceSearchPageProps) {
  const [voiceLang, setVoiceLang] = useState<Lang>(lang);
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<VoiceMatchResult | null>(null);
  const [ttsOn, setTtsOn] = useState(true);

  const supportsSpeech = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const speak = (text: string, speakLang: Lang) => {
    if (!ttsOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = speakLang === 'gu' ? 'gu-IN' : speakLang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(utt);
    } catch {
      // ignore speech synthesis restrictions
    }
  };

  const runSearch = (text: string) => {
    const matched = matchVoiceBusQuery(text, voiceLang);
    setResult(matched);
    speak(matched.spokenResponse, matched.lang);
  };

  const startListening = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setStatus('Voice recognition is not supported in this browser. Type your search below.');
      return;
    }
    const rec = new Rec();
    rec.lang = voiceLang === 'gu' ? 'gu-IN' : voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);
    setStatus('Listening... speak your destination or route.');

    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim() || '';
      if (spoken) {
        setTranscript(spoken);
        setStatus(`Recognized: "${spoken}"`);
        runSearch(spoken);
      }
    };
    rec.onerror = () => {
      setStatus('Could not capture voice. Check microphone permission or type below.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(transcript);
  };

  return (
    <div className="max-w-3xl mx-auto px-1 sm:px-0 py-2 space-y-4">
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-5 space-y-4 text-center">
        <div className="flex flex-wrap items-center justify-between gap-2 text-left">
          <div>
            <h1 className="text-[22px] font-bold text-[#12355B]">Voice-Based Bus Search</h1>
            <p className="text-[13px] text-[#4B5563]">
              Speak or type in Gujarati, Hindi, or English to search BRTS &amp; AMTS routes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as Lang)}
              aria-label="Voice language"
              className="min-h-[38px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px] font-semibold"
            >
              <option value="en">English (IN)</option>
              <option value="hi">हिन्दी (HI)</option>
              <option value="gu">ગુજરાતી (GU)</option>
            </select>
            <button
              type="button"
              aria-pressed={ttsOn}
              onClick={() => setTtsOn((v) => !v)}
              className={`min-h-[38px] px-2.5 rounded-[6px] border text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                ttsOn ? 'bg-[#12355B] text-white border-[#12355B]' : 'bg-[#F7F7F2] text-[#4B5563] border-[#CBD0C8]'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voice reply</span>
            </button>
          </div>
        </div>

        {/* Microphone Action Button */}
        <div className="py-3 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={startListening}
            aria-label="Start voice search"
            className={`h-20 w-20 rounded-full inline-flex items-center justify-center shadow-md transition-all cursor-pointer ${
              listening
                ? 'bg-[#B91C1C] text-white ring-8 ring-[#B91C1C]/25 animate-pulse'
                : 'bg-[#F28C28] hover:bg-[#DE7B1A] text-[#12355B]'
            }`}
          >
            {listening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
          </button>
          <p className="text-[12px] font-semibold text-[#4B5563]">
            {status || (supportsSpeech ? 'Tap the microphone and speak' : 'Voice unavailable in this browser — use text search below')}
          </p>
        </div>

        {/* Manual Search / Transcript Box */}
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder={EXAMPLES[voiceLang][0]}
            aria-label="Recognized text or manual search"
            className="flex-1 min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-[6px] bg-[#12355B] text-white font-semibold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search</span>
          </button>
          {(transcript || result) && (
            <button
              type="button"
              onClick={() => {
                setTranscript('');
                setResult(null);
                setStatus(null);
              }}
              aria-label="Clear search"
              className="min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] text-[#4B5563] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </form>

        {/* Example Commands */}
        <div className="flex flex-wrap justify-center gap-1.5 pt-1">
          {EXAMPLES[voiceLang].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setTranscript(ex);
                runSearch(ex);
              }}
              className="px-2.5 py-1 rounded-[6px] bg-[#F7F7F2] border border-[#D4D8D2] text-[11px] font-medium text-[#12355B] hover:border-[#F28C28] cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>
      </section>

      {/* Search Results */}
      {result && (
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-[#12355B]">
                {result.matchedStopName
                  ? `Routes to ${result.matchedStopName}`
                  : result.intent === 'nearest_stop'
                    ? 'Nearest Stop Lookup'
                    : result.intent === 'route_lookup'
                      ? 'Route Details'
                      : 'Did you mean one of these?'}
              </h2>
              <p className="text-[12px] text-[#4B5563]">{result.spokenResponse}</p>
            </div>
            {result.matchedStopId && (
              <button
                type="button"
                onClick={() => onSelectDestination(result.matchedStopId!)}
                className="min-h-[38px] px-3 rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[12px] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Plan trip</span>
              </button>
            )}
          </div>

          {result.matchingRoutes.length > 0 && (
            <div className="divide-y divide-[#E5E7E2] border border-[#E5E7E2] rounded-[6px]">
              {result.matchingRoutes.map((r) => (
                <div key={r.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#12355B] text-white font-mono text-[11px] font-bold">
                        {r.network} {r.code}
                      </span>
                      <span className="font-semibold text-[#12355B]">{r.name}</span>
                    </div>
                    <div className="text-[11px] text-[#4B5563] mt-0.5">
                      Via: {r.viaStops.join(' → ')}
                    </div>
                  </div>
                  <div className="font-mono text-[12px] text-[#4B5563] shrink-0">
                    Every {r.frequencyMins}m · {r.fareRange}
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {result.suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setTranscript(s.name);
                    runSearch(s.name);
                  }}
                  className="min-h-[36px] px-3 rounded-[6px] border border-[#12355B] text-[#12355B] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
