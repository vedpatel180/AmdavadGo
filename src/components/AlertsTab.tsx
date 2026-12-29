import { AlertTriangle, ArrowRight, CloudRain, Info } from 'lucide-react';
import { useState } from 'react';
import { SERVICE_ALERTS } from '../data/transitData';
import type { AlertCategory, Language } from '../types/transit';
import type { Translations } from '../utils/i18n';
import { RouteBadge } from './RouteBadge';

interface AlertsTabProps {
  language: Language;
  onPlanDetour: (fromStopId: string, toStopId: string) => void;
  t: Translations;
}

export function AlertsTab({ language, onPlanDetour, t }: AlertsTabProps) {
  const [filter, setFilter] = useState<'ALL' | AlertCategory>('ALL');

  const alerts = SERVICE_ALERTS.filter((a) => (filter === 'ALL' ? true : a.category === filter));

  return (
    <div className="flex flex-col">
      <div className="p-3.5 bg-white dark:bg-[#181A1E] border-b border-[#E2E4E7] dark:border-[#2A2D33]">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F4F6]">
            {t.activeAlerts}
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
            {alerts.length} active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter alerts">
          {(
            [
              { value: 'ALL', label: t.all },
              { value: 'weather', label: 'Weather' },
              { value: 'metro', label: 'Metro Work' },
              { value: 'event', label: 'Events' },
              { value: 'traffic', label: 'Traffic' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={filter === opt.value}
              onClick={() => setFilter(opt.value)}
              className={`px-2 py-1 text-[11px] font-medium rounded-[3px] border whitespace-nowrap cursor-pointer ${
                filter === opt.value
                  ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                  : 'bg-white dark:bg-[#202329] text-[#525866] dark:text-[#9CA3AF] border-[#E2E4E7] dark:border-[#323640]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[#E2E4E7] dark:divide-[#2A2D33]">
        {alerts.map((alert) => {
          const title =
            language === 'gu' ? alert.titleGu : language === 'hi' ? alert.titleHi : alert.title;
          const desc =
            language === 'gu'
              ? alert.descriptionGu
              : language === 'hi'
                ? alert.descriptionHi
                : alert.description;

          const Icon =
            alert.category === 'weather'
              ? CloudRain
              : alert.severity === 'info'
                ? Info
                : AlertTriangle;

          const sevClass =
            alert.severity === 'disruption'
              ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
              : alert.severity === 'warning'
                ? 'text-[#B45309] dark:text-[#FCD34D]'
                : 'text-[#475569] dark:text-[#CBD5E1]';

          return (
            <article key={alert.id} className="p-3.5 bg-white dark:bg-[#181A1E]">
              <div className="flex items-start justify-between gap-2">
                <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${sevClass}`}>
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="capitalize">{alert.severity}</span>
                </div>
                <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  {alert.updatedAt}
                </span>
              </div>

              <h3 className="mt-1 text-[13px] font-bold text-[#111315] dark:text-[#F3F4F6]">
                {title}
              </h3>
              <p className="mt-1 text-[12px] text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                {desc}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {alert.affectedRoutes.map((label) => {
                  const [net, code] = label.split(' ');
                  return (
                    <RouteBadge
                      key={label}
                      network={net === 'BRTS' ? 'BRTS' : 'AMTS'}
                      code={code || ''}
                      size="sm"
                    />
                  );
                })}
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-[#ECEDEF] dark:border-[#24272F] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#525866] dark:text-[#9CA3AF] leading-snug">
                  {alert.alternativeText}
                </span>
                <button
                  type="button"
                  onClick={() => onPlanDetour(alert.alternativeFromStopId, alert.alternativeToStopId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-[3px] border border-[#D4D7DC] dark:border-[#3A3F4A] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-[#24272F] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.planDetour}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
