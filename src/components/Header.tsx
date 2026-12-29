import { MessageSquare, Moon, Sun } from 'lucide-react';
import type { Language } from '../types/transit';
import type { Translations } from '../utils/i18n';

interface HeaderProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSathi: () => void;
  t: Translations;
}

const LANG_OPTIONS: Array<{ value: Language; label: string; aria: string }> = [
  { value: 'en', label: 'EN', aria: 'English' },
  { value: 'gu', label: 'ગુ', aria: 'Gujarati' },
  { value: 'hi', label: 'हि', aria: 'Hindi' },
];

export function Header({
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  onOpenSathi,
  t,
}: HeaderProps) {
  return (
    <header className="h-12 shrink-0 flex items-center justify-between gap-4 px-3 sm:px-4 bg-white dark:bg-[#181A1E] border-b border-[#E2E4E7] dark:border-[#2A2D33] z-30">
      {/* Brand mark: minimal twin-corridor transit glyph + crisp wordmark */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] bg-[#111315] dark:bg-[#F3F4F6] overflow-hidden"
          aria-hidden="true"
        >
          <span className="h-full w-1/2 bg-[#B91C1C]" />
          <span className="h-full w-1/2 bg-[#D97706]" />
        </span>
        <span className="text-[15px] font-bold tracking-[-0.02em] text-[#111315] dark:text-[#F3F4F6] whitespace-nowrap shrink-0">
          {t.appName}
        </span>
      </div>

      {/* Right utility controls: compact, crisp, single-line */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Language segmented toggle */}
        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center bg-[#F4F5F6] dark:bg-[#22252B] border border-[#E2E4E7] dark:border-[#30343D] rounded-[4px] p-0.5"
        >
          {LANG_OPTIONS.map((opt) => {
            const active = language === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-label={opt.aria}
                aria-pressed={active}
                onClick={() => onLanguageChange(opt.value)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-[3px] leading-none transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#121315] text-[#111315] dark:text-[#F3F4F6] border border-[#D4D7DC] dark:border-[#424752]'
                    : 'text-[#525866] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Dark mode toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[#E2E4E7] dark:border-[#30343D] bg-white dark:bg-[#22252B] text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F4F5F6] dark:hover:bg-[#2B2F37] transition-colors shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Sathi drawer trigger */}
        <button
          type="button"
          onClick={onOpenSathi}
          className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-[4px] bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] hover:bg-[#262930] dark:hover:bg-[#E5E7EB] text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.sathi}</span>
        </button>
      </div>
    </header>
  );
}
