'use client';

import { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import ThemeControl from '@/components/ui/ThemeControl';
import {
  Settings,
  User,
  KeyRound,
  Award,
  Globe,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  target_exam_id: string | null;
  preferred_language: 'ta' | 'en';
}

const TARGET_EXAM_OPTIONS = [
  {
    id: 'group_2',
    code: 'CCSE-II (All)',
    titleTa: 'TNPSC குரூப் 2 & 2A (அனைத்துப் பதவிகள்)',
    titleEn: 'TNPSC Group 2 & 2A (All Posts)',
    descTa: 'நேர்முக & நேர்முகமற்ற பதவிகள் (Degree Standard)',
    descEn: 'Interview & Non-Interview Posts (Degree Standard)',
  },
  {
    id: 'group_2a',
    code: 'CCSE-IIA',
    titleTa: 'TNPSC குரூப் 2A (நேர்முகமற்றவை)',
    titleEn: 'TNPSC Group 2A (Non-Interview)',
    descTa: 'உதவியாளர் & கணக்காளர் பதவிகள்',
    descEn: 'Assistant & Accountant Services',
  },
  {
    id: 'group_4',
    code: 'CCSE-IV',
    titleTa: 'TNPSC குரூப் 4 & VAO',
    titleEn: 'TNPSC Group 4 & VAO',
    descTa: 'கிராம நிர்வாக அலுவலர் & இளநிலை உதவியாளர்',
    descEn: 'VAO, Junior Assistant & Typist',
  },
  {
    id: 'group_1',
    code: 'CCSE-I',
    titleTa: 'TNPSC குரூப் 1',
    titleEn: 'TNPSC Group 1',
    descTa: 'துணை ஆட்சியர் & DSP பதவிகள்',
    descEn: 'Deputy Collector & DSP Cadre',
  },
];

export default function LearnerSettingsPage() {
  const { lang, setLang, t } = useLanguage();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [fullName, setFullName] = useState('');
  const [targetExam, setTargetExam] = useState('group_2');
  const [prefLang, setPrefLang] = useState<'ta' | 'en'>('ta');
  const [newPassword, setNewPassword] = useState('');

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/learner/profile');
      const data = await res.json();
      if (res.ok && data.profile) {
        setProfile(data.profile);
        setFullName(data.profile.full_name || '');
        setTargetExam(data.profile.target_exam_id || 'group_2');
        setPrefLang(data.profile.preferred_language || lang);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  useEffect(() => {
    if (lang) {
      setPrefLang(lang);
    }
  }, [lang]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/learner/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          target_exam_id: targetExam,
          preferred_language: prefLang,
          new_password: newPassword.trim() ? newPassword.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update settings');
      }

      setLang(prefLang);
      setStatusMessage({
        type: 'success',
        text: t('அமைப்புகள் வெற்றிகரமாக சேமிக்கப்பட்டன!', 'Settings updated successfully!'),
      });
      setNewPassword('');
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Error updating settings' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-slate-100">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm text-slate-400">
          {t('அமைப்புகள் ஏற்றப்படுகின்றன...', 'Loading account preferences...')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto pb-4">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center space-x-2 text-[11px] text-indigo-400 font-semibold tracking-wider uppercase mb-1">
          <span>{t('அமைப்புகள்', 'Preferences')}</span>
          <span>•</span>
          <span>{t('சுயவிவரம் & பாதுகாப்பு', 'Profile & Security')}</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
            <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <span>{t('சுயவிவரம் & கணக்கு அமைப்புகள்', 'Profile & Account Settings')}</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          {t(
            'இலக்கு தேர்வு, இயல்புநிலை மொழி மற்றும் பாதுகாப்பு அமைப்புகளை நிர்வகிக்கவும்.',
            'Manage your target examination, default language, and security credentials.'
          )}
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-3.5 sm:p-4 rounded-xl border flex items-center space-x-2.5 text-xs ${
            statusMessage.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6">
        <h2 className="text-sm font-bold text-white mb-3">{t('திரைத் தோற்றம்', 'Appearance')}</h2>
        <ThemeControl lang={lang} />
        <p className="text-xs text-slate-400 mt-2">{t('இந்தச் சாதனத்தில் உங்கள் விருப்பம் சேமிக்கப்படும்.', 'Your theme preference is saved on this device.')}</p>
      </section>
      <form onSubmit={handleSave} className="bg-slate-900/80 border border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-7 space-y-5 sm:space-y-6 shadow-sm">
        {/* 1. General Information */}
        <div className="space-y-3 sm:space-y-4">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-400" />
            {t('பொதுவான விவரங்கள்', 'General Information')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {t('மின்னஞ்சல் முகவரி', 'Email Address')}
              </label>
              <input
                type="text"
                disabled
                value={profile.email}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-500 cursor-not-allowed font-mono"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                {t('நிர்வாகியால் நிர்வகிக்கப்படும் கணக்கு', 'Account managed by Platform Admin')}
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {t('முழு பெயர்', 'Full Name')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* 2. Target Exam Cards (Touch-friendly on Mobile & Desktop) */}
        <div className="space-y-3 sm:space-y-4 pt-4 border-t border-slate-800">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            {t('முதன்மை இலக்கு தேர்வு', 'Primary Target Examination')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TARGET_EXAM_OPTIONS.map((ex) => {
              const selected = targetExam === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setTargetExam(ex.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.99] flex items-start justify-between gap-2 ${
                    selected
                      ? 'bg-indigo-600/20 border-indigo-500 ring-1 ring-indigo-500/40'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-bold text-indigo-400 uppercase block">
                      {ex.code}
                    </span>
                    <p className="text-xs font-bold text-white mt-0.5">
                      {lang === 'ta' ? ex.titleTa : ex.titleEn}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {lang === 'ta' ? ex.descTa : ex.descEn}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      selected
                        ? 'bg-indigo-600 border-indigo-400 text-white'
                        : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Language Preference Cards */}
        <div className="space-y-3 pt-4 border-t border-slate-800">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-400" />
            {t('இயல்புநிலை மொழி', 'Default Language')}
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'ta' as const, label: 'தமிழ் (Tamil)', sub: 'Recommended' },
              { id: 'en' as const, label: 'English', sub: 'Bilingual / EN' },
            ].map((l) => {
              const active = prefLang === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setPrefLang(l.id);
                    setLang(l.id);
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer active:scale-[0.99] ${
                    active
                      ? 'bg-emerald-600/15 border-emerald-500 text-white'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold">{l.label}</p>
                  <p className="text-[10px] text-slate-400">{l.sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Security & Password */}
        <div className="space-y-3 pt-4 border-t border-slate-800">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-rose-400" />
            {t('கடவுச்சொல் மாற்றம்', 'Security & Password')}
          </h3>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">
              {t('புதிய கடவுச்சொல் (மாற்ற விரும்பவில்லை எனில் காலியாக விடவும்)', 'Change Password (leave blank to keep current)')}
            </label>
            <input
              type="password"
              placeholder={t('புதிய கடவுச்சொல்லை உள்ளிடவும்', 'Enter new strong password')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full sm:w-1/2 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto justify-center px-6 py-3 sm:py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition active:scale-[0.98] flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{t('சேமிக்கப்படுகிறது...', 'Saving Changes...')}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t('அமைப்புகளை சேமி', 'Save Preferences')}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
