'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ThemeControl from '@/components/ui/ThemeControl';
import { activeNavigation } from '@/lib/portal-experience';
import {
  LayoutDashboard,
  Users,
  Award,
  Layers,
  Database,
  PlusCircle,
  UploadCloud,
  CheckCircle2,
  FileText,
  Clock,
  History,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';

const ADMIN_NAV = [
  { href: '/admin', labelEn: 'Dashboard', labelTa: 'முகப்பு', icon: LayoutDashboard },
  { href: '/admin/users', labelEn: 'User Management', labelTa: 'பயனர்கள்', icon: Users },
  { href: '/admin/exams', labelEn: 'Examinations', labelTa: 'தேர்வுகள்', icon: Award },
  { href: '/admin/syllabus', labelEn: 'Syllabus', labelTa: 'பாடத்திட்டம்', icon: Layers },
  { href: '/admin/questions', labelEn: 'Question Bank', labelTa: 'வினா வங்கி', icon: Database },
  { href: '/admin/questions/new', labelEn: 'Add Question', labelTa: 'வினா சேர்த்தல்', icon: PlusCircle },
  { href: '/admin/import', labelEn: 'Import Centre', labelTa: 'பதிவேற்ற மையம்', icon: UploadCloud },
  { href: '/admin/quality', labelEn: 'Quality & Coverage', labelTa: 'தரம் & பாடத்திட்டம்', icon: ShieldAlert },
  { href: '/admin/verification', labelEn: 'Verification', labelTa: 'சரிபார்ப்பு', icon: CheckCircle2 },
  { href: '/admin/tests', labelEn: 'Test Management', labelTa: 'தேர்வு மேலாண்மை', icon: FileText },
  { href: '/admin/pyq', labelEn: 'PYQ Papers', labelTa: 'முந்தைய வினாத்தாள்கள்', icon: Clock },
  { href: '/admin/syllabus/mappings', labelEn: 'Mapping Review', labelTa: 'பாடத்திட்டப் பொருத்தம்', icon: Layers },
  { href: '/admin/quality/release', labelEn: 'Release Queue', labelTa: 'வெளியீட்டு வரிசை', icon: CheckCircle2 },
  { href: '/admin/audit', labelEn: 'Audit & History', labelTa: 'செயல் வரலாறு', icon: History },
];

const NAV_GROUPS = [
  { labelEn: 'Overview', labelTa: 'கண்ணோட்டம்', paths: ['/admin'] },
  { labelEn: 'Content', labelTa: 'உள்ளடக்கம்', paths: ['/admin/questions', '/admin/questions/new', '/admin/import'] },
  { labelEn: 'Quality control', labelTa: 'தரக் கட்டுப்பாடு', paths: ['/admin/verification', '/admin/quality', '/admin/quality/release'] },
  { labelEn: 'Exams & syllabus', labelTa: 'தேர்வு மற்றும் பாடத்திட்டம்', paths: ['/admin/exams', '/admin/syllabus', '/admin/syllabus/mappings', '/admin/pyq', '/admin/tests'] },
  { labelEn: 'Administration', labelTa: 'நிர்வாகம்', paths: ['/admin/users', '/admin/audit'] },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeHref = activeNavigation(pathname, ADMIN_NAV.map(item => item.href), "/admin");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lang, setLang] = useState<'ta' | 'en'>('ta');
  const supabase = useMemo(() => createClient(), []);
  const mainContentRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    const controls = () => Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select:not([disabled]), [tabindex="0"]')).filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    controls()[0]?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileMenuOpen(false); }
      if (event.key !== 'Tab') return;
      const elements = controls(), first = elements[0], last = elements.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('keydown', keyboard); menuButtonRef.current?.focus(); };
  }, [mobileMenuOpen]);

  // Auto-scroll main content area to top on route change
  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTop = 0;
    }
  }, [pathname]);

  // Non-blocking background role check (middleware already enforces role server-side)
  useEffect(() => {
    const cachedRole = typeof window !== 'undefined' ? sessionStorage.getItem('tnpsc_verified_role') : null;
    if (cachedRole === 'admin') return;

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

        if (profile?.role !== 'admin') {
          sessionStorage.setItem('tnpsc_verified_role', 'learner');
          router.replace('/learner');
          return;
        }
        sessionStorage.setItem('tnpsc_verified_role', 'admin');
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
    window.location.href = '/login';
  };

  return (
    <div className="ui-shell ui-admin h-screen h-[100dvh] w-full overflow-hidden flex flex-col lg:flex-row">
      <a href="#admin-main" className="ui-skip-link">Skip to main content</a>
      {/* Mobile Header */}
      <header inert={mobileMenuOpen} className="ui-topbar lg:hidden flex items-center justify-between gap-2 p-3 border-b shrink-0 z-30">
        <div className="ui-brand flex items-center space-x-2">
          <ShieldAlert className="w-6 h-6 text-amber-400" />
          <span className="font-bold text-sm tracking-wide">
            {lang === 'ta' ? 'நிர்வாகி தளம்' : 'Admin Portal'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeControl compact lang={lang} />
          <button
            onClick={() => setLang(l => (l === 'ta' ? 'en' : 'ta'))}
            className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
          >
            {lang === 'ta' ? 'English' : 'தமிழ்'}
          </button>
          <button
            ref={menuButtonRef}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle admin navigation" aria-expanded={mobileMenuOpen} aria-controls="admin-sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Mobile Backdrop Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-30 lg:hidden transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar for Desktop & Mobile drawer - 100% Fixed to Left */}
      <aside
        id="admin-sidebar" ref={drawerRef} role={mobileMenuOpen ? "dialog" : undefined} aria-modal={mobileMenuOpen || undefined} aria-label="Admin navigation"
        className={`fixed top-0 left-0 bottom-0 h-screen h-[100dvh] w-64 ui-sidebar border-r flex flex-col justify-between z-40 transition-transform duration-200 ease-in-out ${
          mobileMenuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0'
        }`}
      >
        {mobileMenuOpen && <button className="ui-button m-2 lg:hidden" onClick={()=>setMobileMenuOpen(false)} aria-label="Close navigation"><X className="w-4 h-4" />Close menu</button>}
        {/* Brand header - Fixed at top */}
        <div className="p-5 border-b border-slate-700/80 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-white">TNPSC Admin</h1>
              <p className="text-xs text-slate-400">
                {lang === 'ta' ? 'மேலாண்மை தளம்' : 'Control Center'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setLang(l => (l === 'ta' ? 'en' : 'ta'))}
            className="hidden lg:inline-flex text-xs px-2 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
          >
            {lang === 'ta' ? 'EN' : 'தமிழ்'}
          </button>
        </div>

        {/* Navigation Links - Scrollable middle section */}
        <nav aria-label="Admin navigation" className="p-3 space-y-1 flex-1 min-h-0 overflow-y-auto">
          {NAV_GROUPS.map(group => (
            <section key={group.labelEn} className="mb-4 space-y-1">
              <h2 className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{lang === 'ta' ? group.labelTa : group.labelEn}</h2>
              {group.paths.map(path => ADMIN_NAV.find(item => item.href === path)!).map((item) => {
            const Icon = item.icon;
            const isActive = activeHref === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-3 py-3 min-h-11 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                  <span>{lang === 'ta' ? item.labelTa : item.labelEn}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-amber-400" />}
              </Link>
            );
          })}
            </section>
          ))}
        </nav>

        {/* Bottom Actions - Fixed at bottom */}
        <div className="shrink-0">
          <div className="p-3 border-t border-slate-700/80"><ThemeControl lang={lang} /></div>

          {/* Footer with logout */}
          <div className="p-3 border-t border-slate-700/80">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-3 px-3 py-3 min-h-11 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'ta' ? 'வெளியேறு' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area - Independently scrollable */}
      <main
        ref={mainContentRef} id="admin-main" tabIndex={-1} inert={mobileMenuOpen}
        className="flex-1 min-w-0 min-h-0 lg:ml-64 h-full overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-8 space-y-4 ui-content-scroll"
      >
        {children}
      </main>
    </div>
  );
}

