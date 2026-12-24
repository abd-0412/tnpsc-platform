'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { normalizeTheme, resolveTheme, type ThemePreference } from '@/lib/portal-experience';
export type { ThemePreference } from '@/lib/portal-experience';
const KEY = 'tnpsc-theme';
function readPreference(): ThemePreference {
  try { return normalizeTheme(localStorage.getItem(KEY)); }
  catch { return 'dark'; }
}
function applyTheme(preference: ThemePreference) {
  const theme = resolveTheme(preference, matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}
const ThemeContext = createContext<{ preference: ThemePreference; setPreference: (value: ThemePreference) => void }>({
  preference: 'dark', setPreference: () => {},
});
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setState] = useState<ThemePreference>('dark');
  useEffect(() => {
    const sync = () => { const value = readPreference(); setState(value); applyTheme(value); };
    sync();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const systemChange = () => { if (readPreference() === 'system') applyTheme('system'); };
    mq.addEventListener('change', systemChange);
    window.addEventListener('storage', sync);
    return () => { mq.removeEventListener('change', systemChange); window.removeEventListener('storage', sync); };
  }, []);
  function setPreference(value: ThemePreference) {
    setState(value);
    applyTheme(value);
    try { localStorage.setItem(KEY, value); } catch { /* Theme still applies for this session. */ }
  }
  return <ThemeContext.Provider value={{ preference, setPreference }}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
