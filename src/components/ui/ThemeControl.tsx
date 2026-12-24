'use client';

import { Moon, Sun, Monitor } from 'lucide-react';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';

export default function ThemeControl({ compact = false, lang = 'en' }: { compact?: boolean; lang?: 'en' | 'ta' }) {
  const { preference, setPreference } = useTheme();
  const Icon = preference === 'light' ? Sun : preference === 'system' ? Monitor : Moon;
  const label = lang === 'ta' ? 'திரைத் தோற்றம்' : 'Appearance';
  return (
    <label className={`flex min-w-0 items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 ${compact ? 'px-1.5 py-1' : 'px-3 py-2'}`}>
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      {!compact && <span className="text-xs font-medium flex-1">{label}</span>}
      <select aria-label={label} value={preference} onChange={e => setPreference(e.target.value as ThemePreference)}
        className="min-w-0 max-w-full bg-slate-800 text-slate-200 rounded text-xs py-1 cursor-pointer">
        <option value="dark">Dark</option>
        <option value="light">Light</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}
