'use client';

import { useEffect, useState } from 'react';

export default function PWASplashScreen() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('tnpsc_splash_shown') === '1') return;

    sessionStorage.setItem('tnpsc_splash_shown', '1');
    setVisible(true);

    const exitTimer = setTimeout(() => setExiting(true), 780);
    const hideTimer = setTimeout(() => setVisible(false), 1220);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#070a19] select-none transition-all duration-500 ease-out ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient radial glow */}
      <div className="absolute w-72 h-72 rounded-full bg-indigo-600/20 blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute w-48 h-48 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />

      {/* Emblem & Ring */}
      <div className="relative flex flex-col items-center gap-5 px-6 text-center">
        <div className="relative">
          <div className="absolute -inset-3 rounded-[2rem] border border-amber-400/25 animate-ping opacity-30" />
          <div className="w-24 h-24 rounded-3xl bg-[#0f1230] border border-amber-400/40 shadow-2xl shadow-indigo-950/80 flex items-center justify-center overflow-hidden animate-in zoom-in-90 duration-300">
            <img
              src="/icons/icon-192.png"
              alt="TNPSC Smart Prep"
              className="w-20 h-20 object-contain"
            />
          </div>
        </div>

        <div className="space-y-1 animate-in fade-in-50 duration-500">
          <h1 className="text-xl font-black tracking-tight text-white">
            TNPSC <span className="text-amber-400">Smart Prep</span>
          </h1>
          <p className="text-xs text-slate-400 font-medium font-tamil">
            தமிழ்நாடு அரசுப் பணியாளர் தேர்வு தளம்
          </p>
        </div>

        {/* Sleek Shimmer Progress Bar */}
        <div className="w-40 h-1 rounded-full bg-slate-800/90 overflow-hidden mt-1">
          <div className="h-full bg-gradient-to-r from-indigo-500 via-amber-400 to-indigo-500 rounded-full animate-[pulse_0.8s_ease-in-out_infinite] w-full origin-left" />
        </div>
      </div>
    </div>
  );
}
