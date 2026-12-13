import React, { useState } from 'react';
import { Building2, KeyRound, Languages, ShieldCheck } from 'lucide-react';
import { getRoleLabel, hashPin } from '../db/database';
import { useT } from '../i18n/translations';
import type { AppUser, Language } from '../types';
import { PWAInstallButton } from './PWAControls';

interface LoginScreenProps {
  users: AppUser[];
  lang: Language;
  onToggleLang: () => void;
  onLogin: (user: AppUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  users,
  lang,
  onToggleLang,
  onLogin,
}) => {
  const t = useT(lang);
  const activeUsers = users.filter((u) => u.active);
  const [selectedUsername, setSelectedUsername] = useState<string>(
    activeUsers[0]?.username || 'admin'
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedUser =
    activeUsers.find((u) => u.username === selectedUsername) || activeUsers[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setError('');
    setSubmitting(true);
    try {
      const hashed = await hashPin(pin);
      if (hashed !== selectedUser.pinHash) {
        setError(t.invalidPin);
        return;
      }
      onLogin(selectedUser);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1B3B] flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      {/* Top utility row */}
      <div className="mx-auto w-full max-w-4xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-white">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C99A2E]/60 bg-[#102652]">
            <Building2 className="h-5 w-5 text-[#DFB74E]" />
          </div>
          <span className="font-semibold tracking-tight text-sm sm:text-base whitespace-nowrap">
            {t.buildingName}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <PWAInstallButton lang={lang} variant="header" />
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Languages className="h-4 w-4 text-[#DFB74E]" />
            <span>{lang === 'en' ? 'বাংলা' : 'English'}</span>
          </button>
        </div>
      </div>

      {/* Main Centered Auth Grid */}
      <div className="mx-auto my-8 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Architectural Crest Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-[#C99A2E]/35 bg-[#102652] p-7 sm:p-9 text-white flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#DFB74E]">
              {t.offlineReady}
            </p>
            <h1
              className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              {t.buildingName}
            </h1>
            <p className="mt-2 text-base text-slate-200">{t.systemSubtitle}</p>

            <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-sm text-slate-200">
              <div className="flex items-center justify-between">
                <span>{lang === 'bn' ? 'মোট ফ্ল্যাট সংখ্যা' : 'Managed Units'}</span>
                <span className="font-mono font-semibold text-[#DFB74E]">36 Flats</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{lang === 'bn' ? 'মুদ্রা' : 'Currency'}</span>
                <span className="font-mono font-semibold text-[#DFB74E]">BDT (৳)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{lang === 'bn' ? 'তথ্য সংরক্ষণ' : 'Storage Engine'}</span>
                <span className="font-mono font-semibold text-white">IndexedDB · Offline</span>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-xl border border-[#C99A2E]/30 bg-[#0B1B3B]/70 p-4 text-xs text-slate-200 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#DFB74E] shrink-0 mt-0.5" />
              <span>{t.defaultPinNotice}</span>
            </div>
          </div>
        </div>

        {/* Right PIN Login Form */}
        <div className="lg:col-span-6 rounded-2xl bg-white p-7 sm:p-9 shadow-xl flex flex-col justify-center">
          <h2 className="text-xl font-bold text-[#0B1B3B]">{t.loginTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'bn'
              ? 'লোকাল অ্যাকাউন্ট দিয়ে সেশন আনলক করুন'
              : 'Select your local profile and enter your PIN'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                {t.selectProfile}
              </label>
              <div className="grid grid-cols-1 gap-2.5">
                {activeUsers.map((user) => {
                  const selected = user.username === (selectedUser?.username || '');
                  return (
                    <button
                      key={user.username}
                      type="button"
                      onClick={() => {
                        setSelectedUsername(user.username);
                        setError('');
                      }}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors min-h-[54px] ${
                        selected
                          ? 'border-[#0B1B3B] bg-[#0B1B3B]/5 ring-1 ring-[#0B1B3B]'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#0B1B3B]">
                          {user.displayName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          @{user.username}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#9E7214]">
                        {getRoleLabel(user.role, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="login-pin"
                className="block text-xs font-semibold text-slate-600 mb-1.5"
              >
                {t.enterPin}
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="login-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setError('');
                  }}
                  placeholder="••••"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-3 text-base font-mono tracking-widest text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none focus:ring-2 focus:ring-[#0B1B3B]/15"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0B1B3B] py-3.5 text-sm font-semibold text-white hover:bg-[#102652] active:scale-[0.99] transition-all disabled:opacity-50 min-h-[48px]"
            >
              {t.signIn}
            </button>
          </form>
        </div>
      </div>

      <footer className="mx-auto w-full max-w-4xl text-center text-xs text-slate-300/80">
        {t.buildingName} · {t.systemSubtitle} · 100% Free & Offline-First
      </footer>
    </div>
  );
};
