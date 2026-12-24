'use client';

import React, { useState } from'react';
import Link from'next/link';
import {
  WifiOff,
  Wifi,
  Download,
  RefreshCw,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  X
} from'lucide-react';
import { usePWA } from'@/components/pwa/PWAProvider';
import { useLanguage } from'@/context/LanguageContext';

export default function OfflineSyncBanner() {
  const { isOnline, canInstall, installPWA, pendingSyncCount } = usePWA();
  const { lang, t } = useLanguage();
  const [dismissedInstall, setDismissedInstall] = useState(false);
  return (
  <div className="space-y-2 print:hidden">
  {/* Offline Alert Bar */}
  {!isOnline && (
  <div className="bg-amber-950/90 border border-amber-600/50 text-amber-200 px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
  <div className="flex items-center space-x-2.5">
  <WifiOff className="w-4 h-4 text-amber-400 shrink-0 animate-pulse"/>
  <span className="font-tamil">
  {t(
'நீங்கள் தற்போது ஆஃப்லைனில் உள்ளீர்கள். உங்கள் தேர்வுகள் சாதனத்தில் பாதுகாப்பாக சேமிக்கப்படும்!',
'You are offline. Keep your current test open; reconnect before submitting.'
  )}
  </span>
  </div>

  <Link
  href="/learner/offline"
  className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl transition text-[11px] shrink-0 font-mono"
  >
  {t('ஆஃப்லைன் மையம்','Offline Centre')}
  </Link>
  </div>
  )}

  {/* PWA Install Banner */}
  {canInstall && !dismissedInstall && (
  <div className="bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 border border-indigo-500/30 px-4 py-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xl">
  <div className="flex items-center space-x-3">
  <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center shrink-0">
  <Smartphone className="w-4 h-4 text-indigo-400"/>
  </div>
  <div>
  <h4 className="text-white font-bold text-xs flex items-center gap-1.5">
  <span>{t('TNPSC செயலியை உங்கள் மொபைலில் Install செய்க','Install TNPSC Prep as a Mobile App')}</span>
  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.2 rounded-full font-mono">
  PWA
  </span>
  </h4>
  <p className="text-[11px] text-slate-400 font-tamil mt-0.5">
  {t(
'இணையம் இல்லாமலும் அதிவேகமாக இயங்க, ஆஃப்லைனில் மாதிரித் தேர்வுகளை எழுத உடனடியாக இன்ஸ்டால் செய்யுங்கள்.',
'Open TNPSC Prep from your home screen without an app store download.'
  )}
  </p>
  </div>
  </div>

  <div className="flex items-center space-x-2 shrink-0">
  <button
  onClick={installPWA}
  className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold rounded-xl transition text-xs shadow-md shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer"
  >
  <Download className="w-3.5 h-3.5"/>
  <span>{t('செயலியை நிறுவு (Install)','Install App')}</span>
  </button>
  <button
  onClick={() => setDismissedInstall(true)}
  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
  title="Dismiss"
  >
  <X className="w-4 h-4"/>
  </button>
  </div>
  </div>
  )}
  </div>
  );
}

