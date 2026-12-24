'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { LanguageProvider, useLanguage } from '@/context/LanguageContext';
import {
  Home,
  Sparkles,
  FileCheck2,
  Flame,
  Settings,
  LogOut,
  ChevronRight,
  BookOpen,
  Languages,
} from 'lucide-react';
import { PWAProvider } from '@/components/pwa/PWAProvider';
import OfflineSyncBanner from '@/components/learner/OfflineSyncBanner';
import ThemeControl from '@/components/ui/ThemeControl';

interface NavSubTab {
  href: string;
  labelEn: string;
  labelTa: string;
}

interface NavItem {
  href: string;
  labelEn: string;
  labelTa: string;
  icon: any;
  matchPrefixes: string[];
  subTabs?: NavSubTab[];
}

const LEARNER_NAV: NavItem[] = [
  {
    href: '/learner',
    labelEn: 'Home',
    labelTa: 'முகப்பு',
    icon: Home,
    matchPrefixes: ['/learner/tracker', '/learner/study-plan'],
    subTabs: [
      { href: '/learner/study-plan', labelEn: 'Study plan', labelTa: 'படிப்புத் திட்டம்' },
      { href: '/learner/tracker', labelEn: 'Goals & streaks', labelTa: 'இலக்குகள்' },
    ],
  },
  {
    href: '/learner/practice',
    labelEn: 'Study & Practice',
    labelTa: 'பயிற்சி & பாடம்',
    icon: Sparkles,
    matchPrefixes: ['/learner/practice', '/learner/drills', '/learner/syllabus', '/learner/capsules'],
    subTabs: [
      { href: '/learner/practice', labelEn: 'Practice', labelTa: 'பயிற்சி' },
      { href: '/learner/drills', labelEn: 'Drills', labelTa: 'வேகம்' },
      { href: '/learner/syllabus', labelEn: 'Syllabus', labelTa: 'பாடத்திட்டம்' },
      { href: '/learner/capsules', labelEn: 'Capsules', labelTa: 'சுருக்கம்' },
    ],
  },
  {
    href: '/learner/tests',
    labelEn: 'Mock Tests',
    labelTa: 'மாதிரித் தேர்வுகள்',
    icon: FileCheck2,
    matchPrefixes: ['/learner/tests', '/learner/history', '/learner/offline'],
    subTabs: [
      { href: '/learner/tests', labelEn: 'Tests', labelTa: 'தேர்வுகள்' },
      { href: '/learner/history', labelEn: 'History', labelTa: 'வரலாறு' },
      { href: '/learner/offline', labelEn: 'Offline', labelTa: 'ஆஃப்லைன்' },
    ],
  },
  {
    href: '/learner/mistake-vault',
    labelEn: 'Mistakes & Analytics',
    labelTa: 'தவறுகள் & ஆய்வு',
    icon: Flame,
    matchPrefixes: ['/learner/mistake-vault', '/learner/analytics'],
    subTabs: [
      { href: '/learner/mistake-vault', labelEn: 'Mistake Vault', labelTa: 'தவறு பெட்டகம்' },
      { href: '/learner/analytics', labelEn: 'Analytics', labelTa: 'செயல்திறன் ஆய்வு' },
    ],
  },
  {
    href: '/learner/settings',
    labelEn: 'Settings',
    labelTa: 'அமைப்புகள்',
    icon: Settings,
    matchPrefixes: ['/learner/settings', '/learner/exams'],
    subTabs: [
      { href: '/learner/settings', labelEn: 'Preferences', labelTa: 'அமைப்புகள்' },
      { href: '/learner/exams', labelEn: 'Target Exam', labelTa: 'தேர்வு இலக்கு' },
    ],
  },
];

function LearnerLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, t } = useLanguage();
  const supabase = useMemo(() => createClient(), []);
  const mainContentRef = useRef<HTMLElement>(null);

  // Auto-scroll main content area to top on route change
  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTop = 0;
    }
  }, [pathname]);

  // Non-blocking background role check (middleware already enforces role server-side)
  useEffect(() => {
    const cachedRole = typeof window !== 'undefined' ? sessionStorage.getItem('tnpsc_verified_role') : null;
    if (cachedRole === 'learner') return;

    async function checkRole() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          sessionStorage.removeItem('tnpsc_verified_role');
          router.replace('/login');
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single();

        if (profile?.role === 'admin') {
          sessionStorage.setItem('tnpsc_verified_role', 'admin');
          router.replace('/admin');
          return;
        }
        sessionStorage.setItem('tnpsc_verified_role', 'learner');
      } catch (err) {
        console.error('Role verification failed:', err);
      }
    }

    checkRole();
  }, [router, supabase]);

  const handleLogout = async () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('tnpsc_verified_role');
    }
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  const activeNavGroup = LEARNER_NAV.find((item) =>
    item.href === '/learner'
      ? pathname === '/learner' || item.matchPrefixes.some((p) => pathname.startsWith(p))
      : item.matchPrefixes.some((p) => pathname.startsWith(p))
  );

  // Check if current route is an immersive full-screen view (e.g. Live Test Player, Print view, OMR Sheet)
  // These views require distraction-free 100vw x 100vh viewport without sidebar or outer layout padding
  const isImmersiveView =
    (/^\/learner\/tests\/[^\/]+$/.test(pathname) && !pathname.includes('/results')) ||
    pathname.includes('/print') ||
    pathname.includes('/omr-sheet') ||
    pathname.includes('/omr-sync');

  if (isImmersiveView) {
    return (
      <main data-native-theme={pathname.includes('/print') || pathname.includes('/omr-sheet') ? true : undefined} className="fixed inset-0 w-full h-[100dvh] overflow-hidden bg-slate-950 p-0 m-0 z-50">
        {children}
      </main>
    );
  }

  return (
    <div className="ui-shell h-screen h-[100dvh] w-full overflow-hidden flex flex-col lg:flex-row">
      <a href="#learner-main" className="ui-skip-link">Skip to main content</a>
      {/* Mobile Top Bar (Slim: Brand + Language + Sign Out) */}
      <header className="ui-topbar lg:hidden flex items-center justify-between px-4 py-3 border-b shrink-0 z-30">
        <div className="ui-brand flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
            <BookOpen className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm tracking-wide text-white">
            {t('TNPSC Prep', 'TNPSC Prep')}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ThemeControl compact lang={lang} />
          <button
            onClick={toggleLang}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-indigo-400" />
            <span>{lang === 'ta' ? 'English' : 'தமிழ்'}</span>
          </button>
          <button
            onClick={handleLogout}
            aria-label="Sign out" title={t('வெளியேறு', 'Sign Out')}
            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 border border-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Desktop Fixed Sidebar Navigation */}
      <aside className="ui-sidebar hidden lg:flex fixed top-0 left-0 bottom-0 h-screen h-[100dvh] w-64 border-r flex-col justify-between z-40">
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Brand header */}
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-bold text-sm text-white">TNPSC Prep</h1>
                <p className="text-xs text-slate-400">
                  {t('தேர்வு தயாரிப்பு', 'Learner Portal')}
                </p>
              </div>
            </div>
            <button
              onClick={toggleLang}
              className="hidden lg:inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              title={lang === 'ta' ? 'Switch to English' : 'தமிழுக்கு மாறவும்'}
            >
              <Languages className="w-3.5 h-3.5 text-indigo-400" />
              <span>{lang === 'ta' ? 'English' : 'தமிழ்'}</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Learner desktop navigation" className="p-3 space-y-1 flex-1 min-h-0 overflow-y-auto">
            {LEARNER_NAV.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/learner'
                  ? pathname === '/learner' || item.matchPrefixes.some((p) => pathname.startsWith(p))
                  : item.matchPrefixes.some((p) => pathname.startsWith(p));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between px-3 py-3 min-h-11 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                    <span>{lang === 'ta' ? item.labelTa : item.labelEn}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-indigo-400" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer with logout */}
        <div className="p-3 border-t border-slate-800/80 shrink-0 space-y-2">
          <ThemeControl lang={lang} />
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-3 py-3 min-h-11 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('வெளியேறு', 'Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area - Independently scrollable, padded above mobile bottom nav */}
      <main
        ref={mainContentRef} id="learner-main" tabIndex={-1}
        className="portal-learner-main ui-content-scroll flex-1 min-w-0 min-h-0 lg:ml-64 h-full overflow-y-auto overflow-x-hidden p-3 pb-24 sm:p-5 sm:pb-24 lg:p-8 lg:pb-8 space-y-4"
      >
        <OfflineSyncBanner />
        {activeNavGroup?.subTabs && (
          <div
            className={`grid gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 ${
              activeNavGroup.subTabs.length === 4
                ? 'grid-cols-4'
                : activeNavGroup.subTabs.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2'
            }`}
          >
            {activeNavGroup.subTabs.map((tab) => {
              const isSubActive = pathname === tab.href || (tab.href !== '/learner/tests' && pathname.startsWith(tab.href));
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={isSubActive ? "page" : undefined}
                  className={`px-2 sm:px-3.5 py-1.5 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-semibold text-center break-words min-h-11 flex items-center justify-center transition-all border ${
                    isSubActive
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-600/30'
                      : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {lang === 'ta' ? tab.labelTa : tab.labelEn}
                </Link>
              );
            })}
          </div>
        )}
        {pathname.startsWith('/learner/mistake-vault') || pathname.startsWith('/learner/analytics')
          ? <div data-native-theme>{children}</div> : children}
      </main>

      {/* Mobile Bottom Navigation Bar (5 Tabs) */}
      <nav aria-label="Learner navigation" className="ui-bottom-bar portal-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t px-1 py-1.5 flex items-center justify-around">
        {LEARNER_NAV.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/learner'
              ? pathname === '/learner' || item.matchPrefixes.some((p) => pathname.startsWith(p))
              : item.matchPrefixes.some((p) => pathname.startsWith(p));

          const shortEn =
            item.href === '/learner' ? 'Home' :
            item.href === '/learner/practice' ? 'Study' :
            item.href === '/learner/tests' ? 'Tests' :
            item.href === '/learner/mistake-vault' ? 'Mistakes' : 'Settings';
          const shortTa =
            item.href === '/learner' ? 'முகப்பு' :
            item.href === '/learner/practice' ? 'பயிற்சி' :
            item.href === '/learner/tests' ? 'தேர்வு' :
            item.href === '/learner/mistake-vault' ? 'தவறு' : 'அமைப்பு';

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 py-2 rounded-xl min-w-0 flex-1 transition-all ${
                isActive
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
              <span className="text-[10px] font-semibold truncate max-w-[64px]">
                {lang === 'ta' ? shortTa : shortEn}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <PWAProvider>
        <LearnerLayoutContent>{children}</LearnerLayoutContent>
      </PWAProvider>
    </LanguageProvider>
  );
}
