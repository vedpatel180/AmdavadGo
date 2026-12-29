import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { STOPS, STOP_MAP, getStopDisplayName } from '../data/transitData';
import type { Language, Stop } from '../types/transit';

interface StopComboboxProps {
  id: string;
  label: string;
  value: string;
  onChange: (stopId: string) => void;
  placeholder: string;
  language: Language;
  markerColor: 'crimson' | 'saffron' | 'slate';
  rightSlot?: React.ReactNode;
}

export function StopCombobox({
  id,
  label,
  value,
  onChange,
  placeholder,
  language,
  markerColor,
  rightSlot,
}: StopComboboxProps) {
  const selectedStop: Stop | undefined = value ? STOP_MAP[value] : undefined;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return STOPS;
    return STOPS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nameGu.includes(query.trim()) ||
        s.nameHi.includes(query.trim()) ||
        s.landmark.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const dotClass =
    markerColor === 'crimson'
      ? 'bg-[#B91C1C]'
      : markerColor === 'saffron'
        ? 'bg-[#D97706]'
        : 'bg-[#475569]';

  const displayValue = open ? query : selectedStop ? getStopDisplayName(selectedStop, language) : '';

  const selectStop = (stop: Stop) => {
    onChange(stop.id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div
        className={`flex items-center gap-2 h-11 px-2.5 bg-[#F9FAFB] dark:bg-[#1E2026] border rounded-[4px] transition-colors ${
          open
            ? 'border-[#111315] dark:border-[#9CA3AF] bg-white dark:bg-[#181A1E]'
            : 'border-[#E2E4E7] dark:border-[#2F333C] hover:border-[#C5C9D0] dark:hover:border-[#434855]'
        }`}
      >
        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
            setHighlightIdx(0);
          }}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
            setHighlightIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter' && open && filtered[highlightIdx]) {
              e.preventDefault();
              selectStop(filtered[highlightIdx]);
            } else if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
            }
          }}
          className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#8E95A2] focus:outline-none"
        />

        {value && !open && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setOpen(true);
            }}
            aria-label={`Clear ${label}`}
            className="h-6 w-6 inline-flex items-center justify-center text-[#6B7280] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {rightSlot}
      </div>

      {open && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-60 overflow-y-auto civic-scroll bg-white dark:bg-[#181A1E] border border-[#D4D7DC] dark:border-[#343842] rounded-[4px] py-1 shadow-md"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2.5 text-[12px] text-[#6B7280] dark:text-[#9CA3AF]">
              No matching Ahmedabad stop found.
            </li>
          ) : (
            filtered.map((stop, idx) => {
              const isSelected = stop.id === value;
              const isHighlighted = idx === highlightIdx;
              return (
                <li
                  key={stop.id}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectStop(stop);
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer text-[13px] ${
                    isHighlighted
                      ? 'bg-[#F4F5F6] dark:bg-[#242730]'
                      : 'hover:bg-[#F4F5F6] dark:hover:bg-[#242730]'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPin className="h-3.5 w-3.5 mt-0.5 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="font-medium text-[#111315] dark:text-[#F3F4F6] truncate">
                        {getStopDisplayName(stop, language)}
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                        {language !== 'en' ? `${stop.name} · ` : ''}
                        {stop.landmark} · {stop.zone}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 text-[10px] font-mono font-semibold">
                    {stop.networks.includes('BRTS') && (
                      <span className="text-[#B91C1C] dark:text-[#FCA5A5]">BRTS</span>
                    )}
                    {stop.networks.length === 2 && <span className="text-[#9CA3AF]">/</span>}
                    {stop.networks.includes('AMTS') && (
                      <span className="text-[#D97706] dark:text-[#FCD34D]">AMTS</span>
                    )}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
