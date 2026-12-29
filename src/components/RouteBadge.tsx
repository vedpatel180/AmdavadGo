import type { NetworkType } from '../types/transit';

interface RouteBadgeProps {
  network: NetworkType;
  code: string;
  size?: 'sm' | 'md';
}

export function RouteBadge({ network, code, size = 'md' }: RouteBadgeProps) {
  const isBRTS = network === 'BRTS';
  const colors = isBRTS
    ? 'bg-[#B91C1C] text-white'
    : 'bg-[#D97706] text-white';
  const sizing =
    size === 'sm'
      ? 'px-1.5 py-0.5 text-[10px] tracking-tight'
      : 'px-2 py-0.5 text-[11px] tracking-tight';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[3px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 leading-tight ${colors} ${sizing}`}
    >
      <span className="font-sans font-semibold text-[9px] opacity-90">{network}</span>
      <span>{code}</span>
    </span>
  );
}
