import { AlertTriangle, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language, ServiceAlert } from '../types/transit';
import type { Translations } from '../utils/i18n';

interface AlertTickerProps {
  alerts: ServiceAlert[];
  language: Language;
  onDismiss: () => void;
  onOpenAlertsTab: () => void;
  t: Translations;
}

export function AlertTicker({ alerts, language, onDismiss, onOpenAlertsTab, t }: AlertTickerProps) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (alerts.length <= 1) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % alerts.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [alerts.length]);

  if (alerts.length === 0) return null;
  const active = alerts[idx % alerts.length];
  const title = language === 'gu' ? active.titleGu : language === 'hi' ? active.titleHi : active.title;
  const isDisruption = active.severity === 'disruption';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`h-8 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 border-b text-[12px] ${
        isDisruption
          ? 'bg-[#FEF2F2] dark:bg-[#2A1517] border-[#FECACA] dark:border-[#5C2328] text-[#991B1B] dark:text-[#FCA5A5]'
          : 'bg-[#FFFBEB] dark:bg-[#282012] border-[#FDE68A] dark:border-[#55421D] text-[#92400E] dark:text-[#FCD34D]'
      }`}
    >
      <button
        type="button"
        onClick={onOpenAlertsTab}
        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer hover:underline"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate font-medium">{title}</span>
        <span className="hidden sm:inline text-[11px] opacity-80 whitespace-nowrap shrink-0">
          · {active.affectedRoutes.join(', ')}
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
      </button>

      <div className="flex items-center gap-1 shrink-0">
        {alerts.length > 1 && (
          <span className="font-mono text-[10px] tabular-nums opacity-75 px-1">
            {(idx % alerts.length) + 1}/{alerts.length}
          </span>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.dismissAlert}
          className="h-6 w-6 inline-flex items-center justify-center rounded-[3px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
