import { Bus, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  formatAuthError,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type User,
} from '../../lib/firebase';
import type { Lang } from '../../types/nextbus';

type ThemeMode = 'light' | 'dark';

interface LoginPageProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: User) => void;
}

const LOGIN_COPY: Record<
  Lang,
  {
    headline: string;
    subhead: string;
    f1Title: string;
    f1Desc: string;
    f2Title: string;
    f2Desc: string;
    f3Title: string;
    f3Desc: string;
    signInTab: string;
    signUpTab: string;
    cardTitleIn: string;
    cardTitleUp: string;
    googleBtn: string;
    orDivider: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passLabel: string;
    passPlaceholder: string;
    submitIn: string;
    submitUp: string;
    working: string;
    notice: string;
  }
> = {
  en: {
    headline: 'Which bus do I take? Know before you leave.',
    subhead: 'Sign in to AmdavadGo to plan trips across 104 Ahmedabad BRTS stations.',
    f1Title: 'Leave-by & risk labels',
    f1Desc: 'Safe, Tight, or Likely late computed from sample BRTS timetables and delays.',
    f2Title: 'Comfort & accessibility routes',
    f2Desc: 'Filter by less walking, step-free ramps, AC coaches, or quieter buses.',
    f3Title: 'Saved preferences & card demo',
    f3Desc: 'Keep your simulated RFID card balance, reports, and language in sync.',
    signInTab: 'Sign in',
    signUpTab: 'Create account',
    cardTitleIn: 'Sign in to your account',
    cardTitleUp: 'Create your AmdavadGo account',
    googleBtn: 'Continue with Google',
    orDivider: 'or',
    nameLabel: 'Full name',
    namePlaceholder: 'Aarav Patel',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    passLabel: 'Password',
    passPlaceholder: 'At least 6 characters',
    submitIn: 'Sign in',
    submitUp: 'Create account',
    working: 'Signing in...',
    notice: 'Sample data · Simulated & predicted values · Not an official BRTS website',
  },
  hi: {
    headline: 'कौन सी बस लें? निकलने से पहले जानें।',
    subhead: 'अहमदाबाद BRTS के 104 स्टेशनों की यात्रा प्लान करने के लिए AmdavadGo में साइन इन करें।',
    f1Title: 'निकलने का समय और जोखिम',
    f1Desc: 'सैंपल समय-सारिणी के आधार पर सुरक्षित, कम समय या देर की स्थिति।',
    f2Title: 'आराम और सुगम मार्ग',
    f2Desc: 'कम पैदल चलना, रैंप सुविधा, AC बस और कम भीड़ के विकल्प।',
    f3Title: 'कार्ड डेमो और प्राथमिकताएँ',
    f3Desc: 'अपना सिम्युलेटेड RFID बैलेंस, रिपोर्ट और भाषा सहेजें।',
    signInTab: 'साइन इन',
    signUpTab: 'खाता बनाएं',
    cardTitleIn: 'अपने खाते में साइन इन करें',
    cardTitleUp: 'नया AmdavadGo खाता बनाएं',
    googleBtn: 'Google से जारी रखें',
    orDivider: 'या',
    nameLabel: 'पूरा नाम',
    namePlaceholder: 'आरव पटेल',
    emailLabel: 'ईमेल पता',
    emailPlaceholder: 'you@example.com',
    passLabel: 'पासवर्ड',
    passPlaceholder: 'कम से कम 6 अक्षर',
    submitIn: 'साइन इन करें',
    submitUp: 'खाता बनाएं',
    working: 'साइन इन हो रहा है...',
    notice: 'सैंपल डेटा · अनुमानित और सिम्युलेटेड मान · आधिकारिक BRTS वेबसाइट नहीं है',
  },
  gu: {
    headline: 'કઈ બસ લેવી? નીકળતા પહેલા જાણો.',
    subhead: 'અમદાવાદ BRTS ના 104 સ્ટેશનો માટે મુસાફરી પ્લાન કરવા AmdavadGo માં સાઇન ઇન કરો.',
    f1Title: 'નીકળવાનો સમય અને જોખમ',
    f1Desc: 'સેમ્પલ ટાઇમટેબલ આધારિત સુરક્ષિત, ઓછો સમય કે મોડું થવાની માહિતી.',
    f2Title: 'આરામદાયક અને સુલભ રૂટ',
    f2Desc: 'ઓછું ચાલવું, રેમ્પ સુવિધા, AC બસ અને ઓછી ભીડના વિકલ્પો.',
    f3Title: 'કાર્ડ ડેમો અને પસંદગીઓ',
    f3Desc: 'તમારું સિમ્યુલેટેડ RFID બેલેન્સ, રિપોર્ટ અને ભાષા સાચવો.',
    signInTab: 'સાઇન ઇન',
    signUpTab: 'ખાતું બનાવો',
    cardTitleIn: 'તમારા ખાતામાં સાઇન ઇન કરો',
    cardTitleUp: 'નવું AmdavadGo ખાતું બનાવો',
    googleBtn: 'Google સાથે આગળ વધો',
    orDivider: 'અથવા',
    nameLabel: 'પૂરું નામ',
    namePlaceholder: 'આરવ પટેલ',
    emailLabel: 'ઇમેઇલ સરનામું',
    emailPlaceholder: 'you@example.com',
    passLabel: 'પાસવર્ડ',
    passPlaceholder: 'ઓછામાં ઓછા 6 અક્ષરો',
    submitIn: 'સાઇન ઇન કરો',
    submitUp: 'ખાતું બનાવો',
    working: 'સાઇન ઇન થઈ રહ્યું છે...',
    notice: 'સેમ્પલ ડેટા · સિમ્યુલેટેડ અને અંદાજિત મૂલ્યો · સત્તાવાર BRTS વેબસાઇટ નથી',
  },
};

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginPage({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  onAuthenticated,
}: LoginPageProps) {
  const c = LOGIN_COPY[lang];
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const langOptions: Array<{ code: Lang; label: string }> = [
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'हि' },
    { code: 'gu', label: 'ગુ' },
  ];

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      const user = await signInWithGoogle();
      onAuthenticated(user);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Please choose a password with at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      const user =
        mode === 'signin'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password, fullName);
      onAuthenticated(user);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F2] text-[#1C1C1C]">
      {/* Minimal matching header */}
      <header className="bg-[#12355B] text-white border-b border-[#0E2947]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold tracking-tight text-lg whitespace-nowrap shrink-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#F28C28] text-[#12355B]">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>AmdavadGo</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              aria-pressed={theme === 'dark'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/25 bg-[#0E2947] text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FB923C]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-lg border border-white/25 bg-[#0E2947] p-0.5"
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  aria-pressed={lang === opt.code}
                  className={`min-h-[32px] min-w-[32px] px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    lang === opt.code
                      ? 'bg-[#F28C28] text-[#12355B]'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Entry View */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8 sm:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-12 items-center">
          {/* Left: Concise Civic Transit Overview */}
          <section className="space-y-6">
            <div className="space-y-2.5">
              <h1 className="text-[30px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-[#12355B] text-balance">
                {c.headline}
              </h1>
              <p className="text-[15px] text-[#4B5563] leading-relaxed max-w-md">
                {c.subhead}
              </p>
            </div>

            <div className="divide-y divide-[#DCDFD9] border-t border-b border-[#DCDFD9] max-w-md">
              <div className="py-3.5">
                <h2 className="text-[14px] font-bold text-[#12355B]">{c.f1Title}</h2>
                <p className="text-[13px] text-[#4B5563] mt-0.5">{c.f1Desc}</p>
              </div>
              <div className="py-3.5">
                <h2 className="text-[14px] font-bold text-[#12355B]">{c.f2Title}</h2>
                <p className="text-[13px] text-[#4B5563] mt-0.5">{c.f2Desc}</p>
              </div>
              <div className="py-3.5">
                <h2 className="text-[14px] font-bold text-[#12355B]">{c.f3Title}</h2>
                <p className="text-[13px] text-[#4B5563] mt-0.5">{c.f3Desc}</p>
              </div>
            </div>
          </section>

          {/* Right: Sign-In / Create Account Card */}
          <section className="bg-white border border-[#D4D8D2] rounded-[10px] p-6 sm:p-7 space-y-5">
            <h2 className="text-[20px] font-bold tracking-[-0.015em] text-[#12355B]">
              {mode === 'signin' ? c.cardTitleIn : c.cardTitleUp}
            </h2>

            {/* Segmented Mode Switch */}
            <div
              role="tablist"
              aria-label="Account mode"
              className="grid grid-cols-2 p-1 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2] gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-[4px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-[#12355B] text-white'
                    : 'text-[#4B5563] hover:text-[#12355B]'
                }`}
              >
                {c.signInTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-[4px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#12355B] text-white'
                    : 'text-[#4B5563] hover:text-[#12355B]'
                }`}
              >
                {c.signUpTab}
              </button>
            </div>

            {/* Email & Password Form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                    {c.nameLabel}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={c.namePlaceholder}
                    className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px] text-[#1C1C1C] placeholder:text-[#6B7280]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                  {c.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={c.emailPlaceholder}
                  className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px] text-[#1C1C1C] placeholder:text-[#6B7280]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                  {c.passLabel}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={c.passPlaceholder}
                    className="w-full min-h-[44px] pl-3 pr-11 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px] text-[#1C1C1C] placeholder:text-[#6B7280]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded text-[#4B5563] hover:text-[#12355B] cursor-pointer"
                  >
                    {showPass ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-[6px] bg-[#FEE2E2] border border-[#FCA5A5] text-[12px] text-[#7F1D1D] leading-snug"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || googleBusy}
                className="w-full min-h-[46px] rounded-[6px] bg-[#F28C28] hover:bg-[#DE7B1A] text-[#12355B] font-bold text-[14px] transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? c.working : mode === 'signin' ? c.submitIn : c.submitUp}
              </button>
            </form>

            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E5E7E2]" />
              <span className="text-[12px] text-[#6B7280] whitespace-nowrap">{c.orDivider}</span>
              <div className="h-px flex-1 bg-[#E5E7E2]" />
            </div>

            {/* Google Sign-In Button at bottom */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleBusy || busy}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] hover:bg-[#E8ECEF] text-[#1C1C1C] font-semibold text-[14px] transition-colors cursor-pointer disabled:opacity-60"
            >
              <GoogleIcon />
              <span>{googleBusy ? c.working : c.googleBtn}</span>
            </button>
          </section>
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-[11px] text-[#4B5563]">
        {c.notice}
      </footer>
    </div>
  );
}
