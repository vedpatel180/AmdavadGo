import { ArrowRight, Mic, MicOff, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Language, SathiResponse, SathiSuggestedRoute } from '../types/transit';
import type { Translations } from '../utils/i18n';

interface SathiDrawerProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  weatherSafe: boolean;
  onSelectRoute: (fromStopId: string, toStopId: string) => void;
  t: Translations;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  detectedLanguage?: string;
  routes?: SathiSuggestedRoute[];
}

const SAMPLE_PROMPTS = [
  'Gota thi Maninagar java kyo fast route che?',
  'I have an interview at Prahladnagar at 10 AM, when should I leave from Naroda?',
  'कालूपुर रेलवे स्टेशन से बोपल AC बस से कैसे जाएं?',
  'Safest late-night route from Motera Stadium to Vasna?',
];

export function SathiDrawer({
  open,
  onClose,
  language,
  weatherSafe,
  onSelectRoute,
  t,
}: SathiDrawerProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const submitQuery = async (textRaw: string) => {
    const query = textRaw.trim();
    if (!query || loading) return;

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: query }]);
    setInput('');
    setLoading(true);
    setVoiceError(null);

    try {
      const resp = await fetch('/api/sathi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, language, weatherSafe }),
      });
      const data = (await resp.json()) as Partial<SathiResponse>;

      if (!resp.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'error',
            text: data.error || 'Sathi could not answer right now. Please try again.',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: data.reply || '',
            detectedLanguage: data.detectedLanguage,
            routes: data.suggestedRoutes || [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'error',
          text: 'Network error while reaching the Sathi transit service.',
        },
      ]);
    } finally {
      setLoading(false);
      window.setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 60);
    }
  };

  const handleVoiceInput = () => {
    setVoiceError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. You can type your question instead.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
      }
    };
    rec.onerror = () => {
      setVoiceError('Could not capture voice input. Please type your query.');
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.start();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t.sathiTitle}>
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close Sathi drawer"
        onClick={onClose}
        className="flex-1 bg-black/35 cursor-default"
      />

      {/* Drawer panel */}
      <aside className="w-full max-w-[420px] h-full bg-white dark:bg-[#181A1E] border-l border-[#E2E4E7] dark:border-[#2A2D33] flex flex-col">
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#E2E4E7] dark:border-[#2A2D33] shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-[#111315] dark:text-[#F3F4F6] leading-tight">
              {t.sathiTitle}
            </h2>
            <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF]">{t.sathiSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sathi"
            className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[#E2E4E7] dark:border-[#323640] text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Conversation body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto civic-scroll p-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-[13px] text-[#374151] dark:text-[#CBD5E1] leading-relaxed">
                Ask for any BRTS + AMTS route, departure deadline, or diversion in plain English,
                Gujarati, Hindi, or Gujlish.
              </p>
              <div className="space-y-1.5">
                {SAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitQuery(prompt)}
                    className="w-full text-left px-3 py-2 text-[12px] bg-[#F4F5F6] dark:bg-[#202329] hover:bg-[#E8EAED] dark:hover:bg-[#2A2E37] border border-[#E2E4E7] dark:border-[#30343D] rounded-[4px] text-[#111315] dark:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] px-3 py-2.5 rounded-[4px] text-[13px] leading-relaxed border ${
                  msg.role === 'user'
                    ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                    : msg.role === 'error'
                      ? 'bg-[#FEF2F2] dark:bg-[#2A1517] text-[#991B1B] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#5C2328]'
                      : 'bg-[#F4F5F6] dark:bg-[#202329] text-[#111315] dark:text-[#F3F4F6] border-[#E2E4E7] dark:border-[#30343D]'
                }`}
              >
                {msg.text}
              </div>

              {msg.detectedLanguage && (
                <span className="mt-1 text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                  {msg.detectedLanguage}
                </span>
              )}

              {msg.routes && msg.routes.length > 0 && (
                <div className="mt-2 w-full space-y-2">
                  {msg.routes.map((rt, idx) => (
                    <button
                      key={`${rt.fromStopId}_${rt.toStopId}_${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectRoute(rt.fromStopId, rt.toStopId);
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-white dark:bg-[#1E2026] border border-[#D4D7DC] dark:border-[#343842] hover:border-[#B91C1C] dark:hover:border-[#EF4444] rounded-[4px] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-[#111315] dark:text-[#F3F4F6] truncate">
                          {rt.fromName} → {rt.toName}
                        </span>
                        <span className="font-mono text-[12px] font-bold tabular-nums text-[#B91C1C] dark:text-[#FCA5A5] shrink-0">
                          {rt.estimatedMins}m · ₹{rt.estimatedFare}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                        {rt.summary}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono">
                        <span className="text-[#374151] dark:text-[#CBD5E1]">
                          {rt.modeMix}
                          {rt.recommendedLeaveBy ? ` · Leave by ${rt.recommendedLeaveBy}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-sans font-semibold text-[#111315] dark:text-[#F3F4F6]">
                          {t.openInPlanner}
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="text-[12px] text-[#525866] dark:text-[#9CA3AF] px-1">
              Finding best BRTS &amp; AMTS options...
            </div>
          )}
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          className="p-3 border-t border-[#E2E4E7] dark:border-[#2A2D33] bg-[#FAFAFB] dark:bg-[#14161A] shrink-0"
        >
          {voiceError && (
            <p className="mb-2 text-[11px] text-[#B91C1C] dark:text-[#FCA5A5]">{voiceError}</p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label={listening ? t.sathiListening : 'Voice input'}
              className={`h-10 w-10 inline-flex items-center justify-center rounded-[4px] border shrink-0 cursor-pointer transition-colors ${
                listening
                  ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                  : 'bg-white dark:bg-[#1E2026] text-[#374151] dark:text-[#E5E7EB] border-[#D4D7DC] dark:border-[#323640]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? t.sathiListening : t.sathiPlaceholder}
              className="flex-1 min-w-0 h-10 px-3 bg-white dark:bg-[#1E2026] border border-[#D4D7DC] dark:border-[#323640] rounded-[4px] text-[13px] text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#111315] dark:focus:border-[#9CA3AF]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t.sathiSend}
              className="h-10 px-3 inline-flex items-center gap-1 rounded-[4px] bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] disabled:opacity-45 text-[12px] font-semibold shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}
