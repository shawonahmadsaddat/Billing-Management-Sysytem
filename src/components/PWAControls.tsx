import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types';

export const PWAInstallButton: React.FC<{
  lang: Language;
  variant?: 'header' | 'card';
}> = ({ lang, variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="text-sm font-medium text-emerald-700">
          {lang === 'bn'
            ? 'অ্যাপটি ইতিমধ্যে আপনার ডিভাইসে ইনস্টল করা আছে।'
            : 'App is installed and running in standalone mode.'}
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-1.5 rounded-lg bg-[#C99A2E] px-3 py-2 text-xs font-semibold text-[#0B1B3B] hover:bg-[#DFB74E] transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
            : 'inline-flex items-center gap-2 rounded-lg bg-[#0B1B3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#102652] transition-colors'
        }
      >
        <Download className="h-4 w-4" />
        <span>{lang === 'bn' ? 'অ্যাপ ইনস্টল' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS || variant === 'card') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'header'
              ? 'inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
              : 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1B3B] hover:bg-slate-50 transition-colors'
          }
        >
          <Smartphone className="h-4 w-4" />
          <span>
            {lang === 'bn' ? 'মোবাইলে ইনস্টল গাইড' : 'Install Guide'}
          </span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 text-[#0B1B3B]">
              <h3 className="text-lg font-bold">
                {lang === 'bn'
                  ? 'হোম স্ক্রিনে অ্যাপ ইনস্টল করুন'
                  : 'Install App on Phone or Desktop'}
              </h3>
              <div className="mt-3 space-y-2.5 text-sm text-slate-600 leading-relaxed">
                <p>
                  <strong>Android (Chrome / Edge):</strong>{' '}
                  {lang === 'bn'
                    ? 'ব্রাউজার মেনু (⋮) থেকে "Install app" অথবা "Add to Home screen" চাপুন।'
                    : 'Tap the browser menu (⋮) and select "Install app" or "Add to Home screen".'}
                </p>
                <p>
                  <strong>iPhone / iPad (Safari):</strong>{' '}
                  {lang === 'bn'
                    ? 'নিচের Share বাটনে চাপুন এবং "Add to Home Screen" বেছে নিন।'
                    : 'Tap the Share button in Safari, then choose "Add to Home Screen".'}
                </p>
                <p>
                  <strong>Desktop (Chrome / Edge):</strong>{' '}
                  {lang === 'bn'
                    ? 'অ্যাড্রেস বারের ডানদিকে থাকা Install আইকনে ক্লিক করুন।'
                    : 'Click the install icon on the right side of the browser address bar.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0B1B3B] py-2.5 text-sm font-semibold text-white hover:bg-[#102652]"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#0B1B3B] border border-[#C99A2E] px-3 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#DFB74E]" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন মোড — লোকাল ডাটা সক্রিয়'
          : 'Offline Mode — Using local IndexedDB storage'}
      </span>
    </div>
  );
};
