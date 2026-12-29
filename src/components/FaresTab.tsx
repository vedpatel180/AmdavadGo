import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import type { Language, RiderType } from '../types/transit';
import type { Translations } from '../utils/i18n';
import { calculateFareComparison, findJourneys } from '../utils/routing';
import { StopCombobox } from './StopCombobox';

interface FaresTabProps {
  initialFromStopId: string;
  initialToStopId: string;
  language: Language;
  t: Translations;
}

export function FaresTab({ initialFromStopId, initialToStopId, language, t }: FaresTabProps) {
  const [fromStopId, setFromStopId] = useState(initialFromStopId || 'navrangpura');
  const [toStopId, setToStopId] = useState(initialToStopId || 'gift_city');
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [tripsPerDay, setTripsPerDay] = useState(2);
  const [riderType, setRiderType] = useState<RiderType>('general');

  const routeInfo = useMemo(() => {
    const found = findJourneys(fromStopId, toStopId, {
      weatherSafe: false,
      accessible: false,
      safeNight: false,
      sort: 'fastest',
    })[0];
    if (!found) {
      return {
        cash: 20,
        janmitra: 16,
        usesBRTS: true,
        usesAMTS: true,
        summary: 'Typical cross-city fare',
      };
    }
    const usesBRTS = found.legs.some((l) => l.type === 'BRTS');
    const usesAMTS = found.legs.some((l) => l.type === 'AMTS');
    return {
      cash: found.totalFare,
      janmitra: found.janmitraFare,
      usesBRTS,
      usesAMTS,
      summary: found.legs
        .filter((l) => l.type !== 'WALK')
        .map((l) => `${l.type} ${l.routeCode}`)
        .join(' + '),
    };
  }, [fromStopId, toStopId]);

  const result = useMemo(
    () =>
      calculateFareComparison({
        singleCashFare: routeInfo.cash,
        singleJanmitraFare: routeInfo.janmitra,
        daysPerWeek,
        tripsPerDay,
        riderType,
        usesBRTS: routeInfo.usesBRTS,
        usesAMTS: routeInfo.usesAMTS,
      }),
    [routeInfo, daysPerWeek, tripsPerDay, riderType],
  );

  const rows = [
    {
      key: 'cash',
      label: t.cashFare,
      sub: `₹${result.singleCashFare} × ${result.monthlyTrips} rides`,
      cost: result.monthlyCashTotal,
    },
    {
      key: 'janmitra',
      label: t.janmitraCard,
      sub: `₹${result.singleJanmitraFare} × ${result.monthlyTrips} rides`,
      cost: result.monthlyJanmitraTotal,
    },
    ...(routeInfo.usesAMTS && !routeInfo.usesBRTS
      ? [{ key: 'amts_pass', label: 'AMTS Monthly Pass', sub: 'Unlimited AMTS rides', cost: result.amtsPassCost }]
      : []),
    ...(routeInfo.usesBRTS && !routeInfo.usesAMTS
      ? [{ key: 'brts_pass', label: 'BRTS Monthly Pass', sub: 'Unlimited Janmarg AC rides', cost: result.brtsPassCost }]
      : []),
    ...(routeInfo.usesBRTS && routeInfo.usesAMTS
      ? [
          { key: 'amts_pass', label: 'AMTS Pass (feeder)', sub: 'AMTS pass + BRTS Janmitra', cost: result.amtsPassCost + Math.round(result.monthlyJanmitraTotal * 0.45) },
          { key: 'brts_pass', label: 'BRTS Pass (trunk)', sub: 'BRTS pass + AMTS Janmitra', cost: result.brtsPassCost + Math.round(result.monthlyJanmitraTotal * 0.35) },
          { key: 'unified_pass', label: 'Unified BRTS + AMTS Pass', sub: 'Both networks unlimited', cost: result.unifiedPassCost },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col">
      {/* Inputs */}
      <div className="p-3.5 bg-white dark:bg-[#181A1E] border-b border-[#E2E4E7] dark:border-[#2A2D33]">
        <h2 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F4F6] mb-2.5">
          {t.fareCalculator}
        </h2>

        <div className="flex flex-col gap-2">
          <StopCombobox
            id="fare-from"
            label={t.fromLabel}
            value={fromStopId}
            onChange={setFromStopId}
            placeholder={t.fromPlaceholder}
            language={language}
            markerColor="crimson"
          />
          <StopCombobox
            id="fare-to"
            label={t.toLabel}
            value={toStopId}
            onChange={setToStopId}
            placeholder={t.toPlaceholder}
            language={language}
            markerColor="saffron"
          />
        </div>

        <p className="mt-2 text-[11px] text-[#525866] dark:text-[#9CA3AF] font-mono">
          Corridor: {routeInfo.summary}
        </p>

        {/* Commute frequency */}
        <div className="mt-3 pt-3 border-t border-[#ECEDEF] dark:border-[#24272F] grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
              <label htmlFor="days-per-week">{t.daysPerWeek}</label>
              <span className="font-mono tabular-nums font-bold">{daysPerWeek}</span>
            </div>
            <input
              id="days-per-week"
              type="range"
              min={1}
              max={7}
              value={daysPerWeek}
              onChange={(e) => setDaysPerWeek(Number(e.target.value))}
              className="w-full accent-[#B91C1C] cursor-pointer"
            />
          </div>

          <div>
            <div className="text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
              {t.tripsPerDay}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((num) => (
                <button
                  key={num}
                  type="button"
                  aria-pressed={tripsPerDay === num}
                  onClick={() => setTripsPerDay(num)}
                  className={`h-7 text-[11px] font-mono font-semibold rounded-[3px] border cursor-pointer ${
                    tripsPerDay === num
                      ? 'bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] border-[#111315] dark:border-[#F3F4F6]'
                      : 'bg-white dark:bg-[#202329] text-[#475569] dark:text-[#CBD5E1] border-[#E2E4E7] dark:border-[#323640]'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rider category */}
        <div className="mt-3">
          <div className="text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB] mb-1.5">
            {t.riderType}
          </div>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label={t.riderType}>
            {(
              [
                { value: 'general', label: t.general },
                { value: 'student', label: t.student },
                { value: 'senior', label: t.senior },
                { value: 'divyang', label: t.divyang },
              ] as Array<{ value: RiderType; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={riderType === opt.value}
                onClick={() => setRiderType(opt.value)}
                className={`h-8 text-[11px] font-semibold rounded-[3px] border whitespace-nowrap cursor-pointer transition-colors ${
                  riderType === opt.value
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-white dark:bg-[#202329] text-[#475569] dark:text-[#CBD5E1] border-[#E2E4E7] dark:border-[#323640] hover:border-[#9CA3AF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Savings Highlight Banner */}
      <div className="p-3.5 bg-[#F0FDF4] dark:bg-[#11241A] border-b border-[#BBF7D0] dark:border-[#1E4D31]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC]">
              {t.recommended}
            </div>
            <div className="text-[14px] font-bold text-[#111315] dark:text-[#F3F4F6] mt-0.5">
              {result.bestOptionLabel}
            </div>
            <p className="text-[11px] text-[#374151] dark:text-[#CBD5E1] mt-0.5">
              {result.breakdownNote}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-[18px] font-bold tabular-nums text-[#15803D] dark:text-[#86EFAC]">
              ₹{result.bestMonthlyCost}
            </div>
            <div className="text-[10px] text-[#525866] dark:text-[#9CA3AF]">{t.perMonth}</div>
          </div>
        </div>

        {result.monthlySavingsVsCash > 0 && (
          <div className="mt-2 pt-2 border-t border-[#BBF7D0] dark:border-[#1E4D31] flex items-center justify-between text-[12px]">
            <span className="text-[#166534] dark:text-[#BBF7D0] font-medium">
              {t.monthlySavings}
            </span>
            <span className="font-mono font-bold tabular-nums text-[#15803D] dark:text-[#86EFAC]">
              ₹{result.monthlySavingsVsCash} saved
            </span>
          </div>
        )}
      </div>

      {/* Comparison Table */}
      <div className="divide-y divide-[#E2E4E7] dark:divide-[#2A2D33] bg-white dark:bg-[#181A1E]">
        {rows.map((row) => {
          const isWinner = row.key === result.bestOption;
          return (
            <div
              key={row.key}
              className={`px-3.5 py-3 flex items-center justify-between gap-2 ${
                isWinner ? 'bg-[#FAFAFB] dark:bg-[#1D2026]' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#111315] dark:text-[#F3F4F6]">
                  <span>{row.label}</span>
                  {isWinner && (
                    <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#86EFAC] shrink-0" aria-hidden="true" />
                  )}
                </div>
                <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                  {row.sub}
                </div>
              </div>
              <div className="font-mono text-[14px] font-bold tabular-nums text-[#111315] dark:text-[#F3F4F6] shrink-0">
                ₹{row.cost}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
