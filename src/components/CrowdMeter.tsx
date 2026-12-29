import type { CrowdInfo } from '../types/transit';

interface CrowdMeterProps {
  crowd: CrowdInfo;
  localizedLabel: string;
  showNote?: boolean;
  compact?: boolean;
}

export function CrowdMeter({ crowd, localizedLabel, showNote = false, compact = false }: CrowdMeterProps) {
  const activeColor =
    crowd.level === 'packed'
      ? 'bg-[#B91C1C] dark:bg-[#EF4444]'
      : crowd.level === 'moderate'
        ? 'bg-[#D97706] dark:bg-[#F59E0B]'
        : 'bg-[#15803D] dark:bg-[#22C55E]';

  const textColor =
    crowd.level === 'packed'
      ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
      : crowd.level === 'moderate'
        ? 'text-[#B45309] dark:text-[#FCD34D]'
        : 'text-[#15803D] dark:text-[#86EFAC]';

  return (
    <div className={compact ? 'inline-flex items-center gap-1.5' : 'flex flex-col gap-0.5'}>
      <span
        className="inline-flex items-center gap-1.5"
        aria-label={`Crowd level: ${localizedLabel}`}
      >
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3].map((dot) => (
            <span
              key={dot}
              className={`h-1.5 w-1.5 rounded-full ${
                dot <= crowd.dots ? activeColor : 'bg-[#D4D7DC] dark:bg-[#3A3E47]'
              }`}
            />
          ))}
        </span>
        <span className={`text-[11px] font-medium leading-none ${textColor}`}>
          {localizedLabel}
        </span>
      </span>
      {showNote && (
        <span className="text-[11px] text-[#525866] dark:text-[#9CA3AF] leading-snug">
          {crowd.note}
        </span>
      )}
    </div>
  );
}
