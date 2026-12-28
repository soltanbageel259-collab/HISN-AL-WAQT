import React, {useState} from 'react';
import {
  BellRing,
  CheckCircle2,
  Download,
  HelpCircle,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ADHAN_SOUND_PRESETS,
  AUTHENTIC_AUDIO_SOURCES,
  IQAMAH_CALLERS,
  IQAMAH_SOUND_PRESETS,
  MUEZZINS,
} from '../data/audioCatalog';
import type {
  AdminAuditEntry,
  AdvanceAlertMinutes,
  AppSettings,
  DhikrCategory,
  DhikrItem,
  IslamicEvent,
  LanguageCode,
  PrayerName,
  PrayerNotificationSoundId,
  UserAudioTrack,
} from '../types';
import {SUPPORTED_LANGUAGES, type UILabels} from '../utils/i18n';
import {ADVANCE_ALERT_OPTIONS, IQAMAH_DELAY_OPTIONS} from '../utils/prayerEngine';
import {APP_BACKGROUNDS} from '../utils/backgrounds';

interface SettingsAdminViewProps {
  initialSection: 'settings' | 'admin';
  settings: AppSettings;
  labels: UILabels;
  adhkar: DhikrItem[];
  events: IslamicEvent[];
  userTracks: UserAudioTrack[];
  auditLogs: AdminAuditEntry[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => void;
  onTestPrayerAlertSound: (prayer: PrayerName, kind?: 'advance' | 'adhan' | 'iqamah') => void;
  onTestIstighfarSalawat?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUploadUserAudio: (file: File, category: UserAudioTrack['category']) => void;
  onDeleteUserTrack: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onAddAdminDhikr: (item: Omit<DhikrItem, 'id'>) => void;
  onToggleDhikrReviewed: (id: string) => void;
  onAddAdminEvent: (ev: Omit<IslamicEvent, 'id'>) => void;
  onRefreshWidgets: () => void;
}

export const SettingsAdminView: React.FC<SettingsAdminViewProps> = ({
  initialSection,
  settings,
  labels,
  adhkar,
  events,
  userTracks,
  auditLogs,
  notificationPermission,
  onRequestNotificationPermission,
  onTestPrayerAlertSound,
  onTestIstighfarSalawat,
  onUpdateSettings,
  onUploadUserAudio,
  onDeleteUserTrack,
  onExportBackup,
  onImportBackup,
  onAddAdminDhikr,
  onToggleDhikrReviewed,
  onAddAdminEvent,
  onRefreshWidgets,
}) => {
  const [section, setSection] = useState<'settings' | 'admin'>(initialSection);
  const [settingsGroup, setSettingsGroup] = useState<1 | 2 | 3 | 4>(1);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [uploadCategory, setUploadCategory] = useState<UserAudioTrack['category']>('adhan');

  // Admin form states
  const [newDhikrAr, setNewDhikrAr] = useState('');
  const [newDhikrEn, setNewDhikrEn] = useState('');
  const [newDhikrSource, setNewDhikrSource] = useState('');
  const [newDhikrAuth, setNewDhikrAuth] = useState('صحيح');
  const [newDhikrCat, setNewDhikrCat] = useState<DhikrCategory>('general_dua');
  const [newDhikrReviewed, setNewDhikrReviewed] = useState(true);

  const [newEvTitleAr, setNewEvTitleAr] = useState('');
  const [newEvTitleEn, setNewEvTitleEn] = useState('');
  const [newEvMonth, setNewEvMonth] = useState(9);
  const [newEvDay, setNewEvDay] = useState(1);

  const [bgFilter, setBgFilter] = useState<'all' | 'photo' | 'art'>('all');
  const backgrounds = APP_BACKGROUNDS;
  const photoCount = backgrounds.filter((b) => b.category === 'photo').length;
  const artCount = backgrounds.filter((b) => b.category === 'art').length;
  const visibleBackgrounds =
    bgFilter === 'all' ? backgrounds : backgrounds.filter((b) => b.category === bgFilter);

  const faqs = [
    {
      qAr: 'هل يعمل القرآن الكريم ومواقيت الصلاة بدون إنترنت بالكامل؟',
      aAr: 'نعم، النص الكامل للقرآن الكريم (114 سورة) ومحرك حساب مواقيت الصلاة (Adhan.js) والأذكار والتقويم الهجري تعمل محلياً 100% بدون الحاجة للاتصال بالإنترنت.',
      qEn: 'Do the Holy Quran and prayer times work 100% offline?',
      aEn: 'Yes. All 114 Surahs, the astronomical prayer calculation engine, verified Adhkar, and the Hijri calendar are bundled locally for full offline access.',
    },
    {
      qAr: 'كيف أضيف صوت أذان أو تلاوة خاصة من جهازي؟',
      aAr: 'من مكتبة الصوتيات أسفل صفحة الإعدادات أو من صفحة الأذان، اختر ملف MP3 أو M4A أو WAV وسيُحفظ محلياً في قاعدة بيانات جهازك (IndexedDB).',
      qEn: 'How can I upload my own Adhan or recitation audio files?',
      aEn: 'Use the local audio uploader in Settings or the Prayer & Adhan page to store MP3, M4A, or WAV files securely in your browser IndexedDB.',
    },
    {
      qAr: 'لماذا يظل المؤذن المختار ثابتاً لجميع الصلوات؟',
      aAr: 'لضمان تجربة سمعية متناسقة وموثوقة، يعتمد التطبيق صوت المؤذن الذي تختاره للصلوات الخمس كلها حتى تقرر تغييره يدوياً.',
      qEn: 'Why does one selected Muezzin apply to all five prayers?',
      aEn: 'Your selected Muezzin remains fixed across all five daily prayers until you manually choose another voice.',
    },
  ];

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPin.trim() === '1448' || adminPin.trim().toLowerCase() === 'admin') {
      setAdminUnlocked(true);
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleCreateDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDhikrAr.trim() || !newDhikrSource.trim()) return;
    onAddAdminDhikr({
      category: newDhikrCat,
      arabic: newDhikrAr.trim(),
      translationEn: newDhikrEn.trim() || 'Authenticated remembrance of Allah.',
      source: newDhikrSource.trim(),
      authenticity: newDhikrAuth.trim() || 'صحيح',
      reviewed: newDhikrReviewed,
    });
    setNewDhikrAr('');
    setNewDhikrEn('');
    setNewDhikrSource('');
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvTitleAr.trim() || !newEvTitleEn.trim()) return;
    onAddAdminEvent({
      hijriMonth: newEvMonth,
      hijriDay: newEvDay,
      titleAr: newEvTitleAr.trim(),
      titleEn: newEvTitleEn.trim(),
      descriptionAr: 'مناسبة إسلامية مضافة عبر لوحة الإدارة.',
      descriptionEn: 'Islamic occasion added via Admin Console.',
    });
    setNewEvTitleAr('');
    setNewEvTitleEn('');
  };

  return (
    <div className="adaptive-page">
      {/* Switch between Settings & Web Admin Console */}
      <div className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EFE7D4] dark:bg-[#08241C] rounded-xl">
          <button
            type="button"
            onClick={() => setSection('settings')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              section === 'settings'
                ? 'bg-[#0D3B2E] text-[#E5C364]'
                : 'text-[#0D3B2E]/75 dark:text-white/75'
            }`}
          >
            {labels.navSettings}
          </button>
          <button
            type="button"
            onClick={() => setSection('admin')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              section === 'admin'
                ? 'bg-[#0D3B2E] text-[#E5C364]'
                : 'text-[#0D3B2E]/75 dark:text-white/75'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{labels.navAdmin}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onRefreshWidgets}
          className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>
            {settings.language === 'ar' ? 'تحديث الويدجات فوراً' : 'Refresh Live Widgets'}
          </span>
        </button>
      </div>

      {section === 'settings' ? (
        <div className="space-y-5">
          {/* 4 Settings Groups Selector */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              {id: 1 as const, ar: '1. التنبيهات والتذكيرات', en: '1. Reminders & Alerts'},
              {id: 2 as const, ar: '2. الصلاة والقرآن والصوت', en: '2. Prayer, Quran & Audio'},
              {id: 3 as const, ar: '3. اللغة والمظهر والخلفيات', en: '3. Language & Themes'},
              {id: 4 as const, ar: '4. النسخ الاحتياطي وحول', en: '4. Backup, FAQ & About'},
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSettingsGroup(g.id)}
                className={`p-3 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  settingsGroup === g.id
                    ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                    : 'bg-[#FAF6EC] dark:bg-[#0D3227] border-[#D4AF37]/25 text-[#0D3B2E] dark:text-[#FBF8F1]'
                }`}
              >
                {settings.language === 'ar' ? g.ar : g.en}
              </button>
            ))}
          </div>

          {settingsGroup === 1 && (
            <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                  {settings.language === 'ar'
                    ? 'مركز التذكيرات وإشعارات الأذان'
                    : 'Reminders & Adhan Notification Center'}
                </h3>

                {notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onRequestNotificationPermission}
                    disabled={notificationPermission === 'granted'}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                      notificationPermission === 'granted'
                        ? 'bg-emerald-700/15 text-emerald-800 dark:text-emerald-300 border border-emerald-600/30 cursor-default'
                        : 'bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] cursor-pointer'
                    }`}
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>
                      {notificationPermission === 'granted'
                        ? settings.language === 'ar'
                          ? 'إشعارات المتصفح مفعّلة'
                          : 'Browser Notifications Active'
                        : settings.language === 'ar'
                        ? 'تفعيل إشعارات المتصفح'
                        : 'Enable Browser Notifications'}
                    </span>
                  </button>
                )}
              </div>

              <div className="adaptive-grid-cards">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 cursor-pointer">
                  <span className="text-sm font-semibold">
                    {settings.language === 'ar'
                      ? 'تفعيل نظام التنبيهات العام'
                      : 'Master Notifications Enabled'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.remindersEnabled}
                    onChange={(e) => onUpdateSettings({remindersEnabled: e.target.checked})}
                    className="w-4 h-4 accent-[#0D3B2E]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 cursor-pointer">
                  <span className="text-sm font-semibold">
                    {settings.language === 'ar'
                      ? 'تذكير أذكار الصباح والمساء'
                      : 'Morning & Evening Adhkar Alerts'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.morningEveningReminder}
                    onChange={(e) => onUpdateSettings({morningEveningReminder: e.target.checked})}
                    className="w-4 h-4 accent-[#0D3B2E]"
                  />
                </label>

                <div className="p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 space-y-2">
                  <label className="block text-xs font-bold text-[#0D3B2E]/85 dark:text-[#E5C364]">
                    {settings.language === 'ar'
                      ? 'التذكير الدوري بالاستغفار والصلاة على النبي ﷺ'
                      : 'Periodic Istighfar & Salawat Reminder'}
                  </label>
                  <select
                    value={settings.istighfarIntervalMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        istighfarIntervalMinutes: Number(e.target.value) as 0 | 15 | 30 | 60,
                      })
                    }
                    className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 cursor-pointer"
                  >
                    <option value={0}>إيقاف / Off</option>
                    <option value={15}>كل 15 دقيقة / Every 15 min</option>
                    <option value={30}>كل 30 دقيقة / Every 30 min</option>
                    <option value={60}>كل 60 دقيقة / Every 60 min</option>
                  </select>
                  {onTestIstighfarSalawat && (
                    <button
                      type="button"
                      onClick={onTestIstighfarSalawat}
                      className="w-full py-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#FAF6EC] dark:bg-[#0D3227] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>
                        {settings.language === 'ar'
                          ? 'تجربة التذكير الصوتي الآن'
                          : 'Test Spoken Reminder'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Granular Per-Prayer Advance Alert, Adhan & Iqamah Notification Sound Settings */}
              <div className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                      {settings.language === 'ar'
                        ? 'تخصيص الأذان والإقامة والتنبيه المسبق لكل صلاة'
                        : 'Per-Prayer Adhan, Iqamah & Advance Alert'}
                    </h4>
                    <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80">
                      {settings.language === 'ar'
                        ? 'يشتغل صوت الأذان المختار عند وقت الصلاة، وصوت الإقامة المختار عند موعد الإقامة تلقائياً.'
                        : 'Your selected Adhan tone plays at prayer time, and your chosen Iqamah sound plays automatically at Iqamah time.'}
                    </p>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer flex items-center gap-1.5 hover:bg-[#134E3D]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {settings.language === 'ar' ? '+ رفع نغمة تنبيه' : '+ Upload Alert Tone'}
                    </span>
                    <input
                      type="file"
                      accept="audio/mp3,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadUserAudio(f, 'adhan');
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-2.5">
                  {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerName[]).map((prayerKey) => {
                    const enabled = settings.prayerAdhanEnabled[prayerKey];
                    const advMinutes = settings.prayerAdvanceMinutes?.[prayerKey] ?? 0;
                    const soundId = settings.prayerNotificationSound?.[prayerKey] ?? 'default_muezzin';
                    const iqamahDelay = settings.iqamahMinutes?.[prayerKey] ?? 15;
                    const iqamahSoundId = settings.prayerIqamahSound?.[prayerKey] ?? 'iqamah:iqamah_hadrawi';

                    return (
                      <div
                        key={prayerKey}
                        className="p-3 rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227]/80 border border-[#D4AF37]/20 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={(e) =>
                                onUpdateSettings({
                                  prayerAdhanEnabled: {
                                    ...settings.prayerAdhanEnabled,
                                    [prayerKey]: e.target.checked,
                                  },
                                })
                              }
                              className="w-4 h-4 accent-[#0D3B2E]"
                            />
                            <span className="font-bold text-sm text-[#0D3B2E] dark:text-[#FBF8F1]">
                              {labels.prayers[prayerKey]}
                            </span>
                          </label>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={!enabled || !settings.remindersEnabled || soundId === 'silent'}
                              onClick={() => onTestPrayerAlertSound(prayerKey, 'adhan')}
                              title={settings.language === 'ar' ? 'تجربة الأذان' : 'Test Adhan'}
                              className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-[11px] font-bold text-[#0D3B2E] dark:text-[#E5C364] disabled:opacity-45 cursor-pointer shrink-0"
                            >
                              {settings.language === 'ar' ? 'أذان' : 'Adhan'}
                            </button>

                            <button
                              type="button"
                              disabled={!enabled || !settings.remindersEnabled || iqamahSoundId === 'silent'}
                              onClick={() => onTestPrayerAlertSound(prayerKey, 'iqamah')}
                              title={settings.language === 'ar' ? 'تجربة الإقامة' : 'Test Iqamah'}
                              className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-[11px] font-bold text-[#0D3B2E] dark:text-[#E5C364] disabled:opacity-45 cursor-pointer shrink-0"
                            >
                              {settings.language === 'ar' ? 'إقامة' : 'Iqamah'}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
                          <div className="xl:col-span-2">
                            <select
                              aria-label={`${labels.prayers[prayerKey]} advance alert minutes`}
                              value={advMinutes}
                              disabled={!enabled || !settings.remindersEnabled}
                              onChange={(e) =>
                                onUpdateSettings({
                                  prayerAdvanceMinutes: {
                                    ...settings.prayerAdvanceMinutes,
                                    [prayerKey]: Number(e.target.value) as AdvanceAlertMinutes,
                                  },
                                })
                              }
                              className="w-full bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {ADVANCE_ALERT_OPTIONS.map((mins) => (
                                <option key={mins} value={mins}>
                                  {mins === 0
                                    ? settings.language === 'ar'
                                      ? 'عند وقت الأذان فقط'
                                      : 'At prayer time only'
                                    : settings.language === 'ar'
                                    ? `مسبق: ${mins} د`
                                    : `Advance: ${mins}m`}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="xl:col-span-4 min-w-0">
                            <select
                              aria-label={`${labels.prayers[prayerKey]} notification sound`}
                              value={soundId}
                              disabled={!enabled || !settings.remindersEnabled}
                              onChange={(e) =>
                                onUpdateSettings({
                                  prayerNotificationSound: {
                                    ...settings.prayerNotificationSound,
                                    [prayerKey]: e.target.value as PrayerNotificationSoundId,
                                  },
                                })
                              }
                              className="w-full bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {ADHAN_SOUND_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                  {settings.language === 'ar' ? preset.labelAr : preset.labelEn}
                                </option>
                              ))}
                              <optgroup
                                label={
                                  settings.language === 'ar'
                                    ? `أصوات المؤذنين (${MUEZZINS.length} مؤذناً)`
                                    : `Muezzin Voices (${MUEZZINS.length})`
                                }
                              >
                                {MUEZZINS.map((m) => (
                                  <option key={m.id} value={`muezzin:${m.id}`}>
                                    {settings.language === 'ar' ? m.nameAr : m.nameEn}
                                  </option>
                                ))}
                              </optgroup>
                              {userTracks.length > 0 && (
                                <optgroup
                                  label={
                                    settings.language === 'ar'
                                      ? 'ملفاتي الصوتية المحلية'
                                      : 'My Local Audio Files'
                                  }
                                >
                                  {userTracks.map((t) => (
                                    <option key={t.id} value={`user:${t.id}`}>
                                      {t.title} ({t.category})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                          </div>

                          <div className="xl:col-span-2">
                            <select
                              aria-label={`${labels.prayers[prayerKey]} iqamah delay`}
                              value={iqamahDelay}
                              disabled={!enabled || !settings.remindersEnabled}
                              onChange={(e) =>
                                onUpdateSettings({
                                  iqamahMinutes: {
                                    ...settings.iqamahMinutes,
                                    [prayerKey]: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {IQAMAH_DELAY_OPTIONS.map((mins) => (
                                <option key={mins} value={mins}>
                                  {settings.language === 'ar'
                                    ? `الإقامة: +${mins} د`
                                    : `Iqamah: +${mins}m`}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="xl:col-span-4 min-w-0">
                            <select
                              aria-label={`${labels.prayers[prayerKey]} iqamah sound`}
                              value={iqamahSoundId}
                              disabled={!enabled || !settings.remindersEnabled}
                              onChange={(e) =>
                                onUpdateSettings({
                                  prayerIqamahSound: {
                                    ...settings.prayerIqamahSound,
                                    [prayerKey]: e.target.value as PrayerNotificationSoundId,
                                  },
                                })
                              }
                              className="w-full bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {IQAMAH_SOUND_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                  {settings.language === 'ar' ? preset.labelAr : preset.labelEn}
                                </option>
                              ))}
                              <optgroup
                                label={
                                  settings.language === 'ar'
                                    ? `أصوات الإقامة (${IQAMAH_CALLERS.length})`
                                    : `Iqamah Voices (${IQAMAH_CALLERS.length})`
                                }
                              >
                                {IQAMAH_CALLERS.map((caller) => (
                                  <option key={caller.id} value={`iqamah:${caller.id}`}>
                                    {settings.language === 'ar' ? caller.nameAr : caller.nameEn}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup
                                label={
                                  settings.language === 'ar'
                                    ? `أصوات المؤذنين (${MUEZZINS.length} مؤذناً)`
                                    : `Muezzin Voices (${MUEZZINS.length})`
                                }
                              >
                                {MUEZZINS.map((m) => (
                                  <option key={m.id} value={`muezzin:${m.id}`}>
                                    {settings.language === 'ar' ? m.nameAr : m.nameEn}
                                  </option>
                                ))}
                              </optgroup>
                              {userTracks.length > 0 && (
                                <optgroup
                                  label={
                                    settings.language === 'ar'
                                      ? 'ملفاتي الصوتية المحلية'
                                      : 'My Local Audio Files'
                                  }
                                >
                                  {userTracks.map((t) => (
                                    <option key={t.id} value={`user:${t.id}`}>
                                      {t.title} ({t.category})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {settingsGroup === 2 && (
            <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-5">
              <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {settings.language === 'ar'
                  ? 'إعدادات القرآن والأذكار ومكتبة الصوتيات المحلية'
                  : 'Quran, Adhkar & Personal Offline Audio Library'}
              </h3>

              <div className="adaptive-grid-cards">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 cursor-pointer">
                  <span className="text-sm font-semibold">
                    {settings.language === 'ar' ? 'ساعة بنظام 24 ساعة' : '24-Hour Clock'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.clock24h}
                    onChange={(e) => onUpdateSettings({clock24h: e.target.checked})}
                    className="w-4 h-4 accent-[#0D3B2E]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 cursor-pointer">
                  <span className="text-sm font-semibold">
                    {settings.language === 'ar' ? 'الانتقال التلقائي للسورة' : 'Auto Next Surah'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.autoNextSurah}
                    onChange={(e) => onUpdateSettings({autoNextSurah: e.target.checked})}
                    className="w-4 h-4 accent-[#0D3B2E]"
                  />
                </label>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20">
                  <span className="text-sm font-semibold">
                    {settings.language === 'ar'
                      ? 'المكتبة الصوتية: تلاوات ومؤذّنون معتمدون بدون نت'
                      : 'Audio Library: Verified Offline Recitations & Muezzins'}
                  </span>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    ✓
                  </span>
                </div>
              </div>

              {/* Personal Offline Audio Uploader */}
              <div className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {settings.language === 'ar'
                      ? 'رفع الصوتيات من الجهاز (تُحفظ محلياً في IndexedDB)'
                      : 'Upload Personal Audio Files (Saved Offline in IndexedDB)'}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={uploadCategory}
                      onChange={(e) =>
                        setUploadCategory(e.target.value as UserAudioTrack['category'])
                      }
                      className="bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <option value="adhan">أذان / Adhan</option>
                      <option value="iqamah">نداء الإقامة / Iqamah</option>
                      <option value="takbeer">تكبيرات / Takbeerat</option>
                      <option value="quran">قرآن / Quran</option>
                      <option value="tasbeeh">تسبيح / Tasbeeh</option>
                      <option value="adhkar">أذكار / Adhkar</option>
                    </select>

                    <label className="px-3.5 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{settings.language === 'ar' ? '+ إضافة صوت من جهازي' : '+ Upload Audio'}</span>
                      <input
                        type="file"
                        accept="audio/mp3,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadUserAudio(f, uploadCategory);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {userTracks.length === 0 ? (
                  <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/75">
                    {settings.language === 'ar'
                      ? 'لا توجد ملفات صوتية مرفوعة من جهازك بعد.'
                      : 'No custom audio files uploaded yet.'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {userTracks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between text-xs py-2 border-b border-[#D4AF37]/15 last:border-0"
                      >
                        <span className="font-semibold truncate text-[#0D3B2E] dark:text-[#FBF8F1]">
                          {t.title} · {t.category} ({Math.round(t.sizeBytes / 1024)} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteUserTrack(t.id)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {settingsGroup === 3 && (
            <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-5">
              <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {settings.language === 'ar'
                  ? 'اللغة (10 لغات) والمظهر وخلفيات التطبيق'
                  : 'Languages (10 Languages), Theme & Backgrounds'}
              </h3>

              <div className="adaptive-grid-split">
                <div className="p-4 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 space-y-2">
                  <label className="block text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {settings.language === 'ar'
                      ? 'لغة التطبيق والاتجاه التلقائي (RTL/LTR)'
                      : 'Interface Language & Direction (RTL/LTR)'}
                  </label>
                  <select
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({language: e.target.value as LanguageCode})}
                    className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-sm font-semibold cursor-pointer"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.englishName} · {l.dir.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">
                      {settings.language === 'ar' ? 'المظهر النهاري / الليلي' : 'Light / Dark Mode'}
                    </div>
                    <div className="text-xs text-[#0D3B2E]/65 dark:text-white/65">
                      {settings.theme === 'dark' ? 'الوضع الليلي الزمردي' : 'الوضع النهاري العاجي'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
                    }
                    className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{settings.theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                </div>
              </div>

              {/* 24 Islamic Backgrounds Gallery with Category Filter */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {settings.language === 'ar'
                      ? `معرض الخلفيات الإسلامية (${backgrounds.length} خلفية)`
                      : `Islamic Background Gallery (${backgrounds.length} Themes)`}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'all' as const,
                          labelAr: `الكل (${backgrounds.length})`,
                          labelEn: `All (${backgrounds.length})`,
                        },
                        {
                          id: 'photo' as const,
                          labelAr: `صور حية (${photoCount})`,
                          labelEn: `Photos (${photoCount})`,
                        },
                        {
                          id: 'art' as const,
                          labelAr: `زخارف إسلامية (${artCount})`,
                          labelEn: `Islamic Art (${artCount})`,
                        },
                      ]
                    ).map((tab) => {
                      const selected = bgFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setBgFilter(tab.id)}
                          className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#D4AF37] text-[#07231B] border-[#D4AF37]'
                              : 'bg-white/70 dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]/85 border-[#D4AF37]/30 hover:border-[#D4AF37]'
                          }`}
                        >
                          {settings.language === 'ar' ? tab.labelAr : tab.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="adaptive-grid-backgrounds">
                  {visibleBackgrounds.map((bg) => {
                    const active = settings.backgroundId === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({backgroundId: bg.id})}
                        className={`relative rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-start ${
                          active
                            ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/40 shadow-md opacity-100'
                            : 'border-transparent opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={bg.img}
                          alt={settings.language === 'ar' ? bg.labelAr : bg.labelEn}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-20 object-cover"
                        />
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[#D4AF37] text-[#0D3B2E] flex items-center justify-center shadow"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <div className="p-1.5 bg-[#0D3B2E] text-[#FBF8F1] text-[11px] font-semibold truncate text-center">
                          {settings.language === 'ar' ? bg.labelAr : bg.labelEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {settingsGroup === 4 && (
            <section className="space-y-5">
              {/* Backup & Restore */}
              <div className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-3">
                <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                  {settings.language === 'ar'
                    ? 'النسخ الاحتياطي والاستعادة (JSON)'
                    : 'Backup & Restore User Data (JSON)'}
                </h3>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onExportBackup();
                      setBackupNotice(
                        settings.language === 'ar'
                          ? 'تم تصدير ملف النسخة الاحتياطية بنجاح.'
                          : 'Backup JSON exported successfully.'
                      );
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{settings.language === 'ar' ? 'تصدير JSON' : 'Export JSON Backup'}</span>
                  </button>

                  <label className="px-4 py-2.5 rounded-xl border border-[#D4AF37]/50 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] cursor-pointer hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>{settings.language === 'ar' ? 'استيراد نسخة' : 'Restore from JSON'}</span>
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        file.text().then((txt) => {
                          onImportBackup(txt);
                          setBackupNotice(
                            settings.language === 'ar'
                              ? 'تمت استعادة البيانات بنجاح.'
                              : 'Backup restored successfully.'
                          );
                        });
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {backupNotice && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {backupNotice}
                  </p>
                )}
              </div>

              {/* FAQ Accordion */}
              <div className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-3">
                <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
                  <HelpCircle className="w-5 h-5" />
                  <span>{settings.language === 'ar' ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}</span>
                </h3>
                <div className="space-y-2">
                  {faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(openFaqIdx === idx ? null : idx)}
                        className="w-full text-start px-4 py-3 text-sm font-bold text-[#0D3B2E] dark:text-[#FBF8F1] cursor-pointer"
                      >
                        {settings.language === 'ar' ? faq.qAr : faq.qEn}
                      </button>
                      {openFaqIdx === idx && (
                        <div className="px-4 pb-3 text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                          {settings.language === 'ar' ? faq.aAr : faq.aEn}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* About & Sources */}
              <div className="rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/35 p-5 space-y-2 text-xs">
                <div className="text-base font-bold text-[#E5C364]">
                  حِصْنُ الوَقْت | HISN AL-WAQT
                </div>
                <p className="text-white/85 leading-relaxed">
                  {settings.language === 'ar'
                    ? 'المصادر المعتمدة: النص القرآني العثماني الموثق (114 سورة / 6236 آية)، مكتبة Adhan.js لحساب المواقيت، تقويم أم القرى، دليل القراء من MP3Quran v3، وأذكار حصن المسلم الموثقة بالمصادر. خالٍ تماماً من الإعلانات.'
                    : 'Verified Sources: Canonical Uthmani Holy Quran (114 Surahs / 6,236 Ayat), Adhan.js astronomical engine, Umm Al-Qura Hijri convention, MP3Quran v3 reciters directory, and authenticated Hisn al-Muslim Adhkar. Strictly ad-free.'}
                </p>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Secure Web Administration Dashboard (Single authorized admin tier; no rejected 3-tier hierarchy) */
        <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/35 p-5 space-y-5">
          {!adminUnlocked ? (
            <form onSubmit={handleUnlockAdmin} className="max-w-md mx-auto py-8 space-y-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#0D3B2E] text-[#E5C364] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {settings.language === 'ar'
                  ? 'لوحة الإدارة الموثقة'
                  : 'Authorized Administration Console'}
              </h3>
              <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75">
                {settings.language === 'ar'
                  ? 'أدخل رمز الدخول الإداري (الرمز الافتراضي للمعاينة: 1448)'
                  : 'Enter Admin PIN to manage reviewed Adhkar, audio attributions, and events (Preview PIN: 1448).'}
              </p>
              <input
                type="password"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                placeholder="PIN (1448)"
                className="w-full bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/40 rounded-xl px-4 py-2.5 text-center font-clock text-sm"
              />
              {pinError && (
                <p role="alert" className="text-xs text-rose-600 font-semibold">
                  {settings.language === 'ar' ? 'رمز الدخول غير صحيح.' : 'Invalid Admin PIN.'}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-[#E5C364] font-bold text-sm cursor-pointer"
              >
                {settings.language === 'ar' ? 'فتح لوحة الإدارة' : 'Unlock Admin Console'}
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {settings.language === 'ar'
                      ? 'إدارة المحتوى الشرعي والتراخيص وسجل التدقيق'
                      : 'Content Governance, Audio Licensing & Audit Log'}
                  </h3>
                  <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70">
                    {settings.language === 'ar'
                      ? 'النص القرآني العثماني محمي ومقفل ضد التعديل العادي حفاظاً على سلامة الوحي.'
                      : 'Canonical Quran text is strictly read-only and protected against ordinary editing.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAdminUnlocked(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold cursor-pointer"
                >
                  {settings.language === 'ar' ? 'قفل الجلسة' : 'Lock Console'}
                </button>
              </div>

              {/* Canonical Quran Protection Banner */}
              <div className="rounded-xl bg-[#0D3B2E] text-[#FBF8F1] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Lock className="w-5 h-5 text-[#E5C364]" />
                  <div>
                    <div className="text-sm font-bold text-[#E5C364]">
                      Canonical Quran Edition: quran-uthmani (Locked)
                    </div>
                    <div className="text-xs text-white/80">
                      114 Surahs · 6,236 Ayat · Integrity Verified · Editing Disabled
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Protected
                </span>
              </div>

              {/* Add Reviewed Dhikr Form */}
              <form
                onSubmit={handleCreateDhikr}
                className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-3"
              >
                <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>
                    {settings.language === 'ar'
                      ? 'إضافة ذكر موثق مع المرجع والمراجعة'
                      : 'Add Authenticated Dhikr with Source'}
                  </span>
                </h4>
                <textarea
                  value={newDhikrAr}
                  onChange={(e) => setNewDhikrAr(e.target.value)}
                  placeholder="النص العربي بالتشكيل..."
                  rows={2}
                  required
                  className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/25 rounded-xl p-2.5 text-sm font-adhkar"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newDhikrEn}
                    onChange={(e) => setNewDhikrEn(e.target.value)}
                    placeholder="English translation"
                    className="bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newDhikrSource}
                    onChange={(e) => setNewDhikrSource(e.target.value)}
                    placeholder="المصدر (مثلاً: رواه مسلم)"
                    required
                    className="bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newDhikrAuth}
                    onChange={(e) => setNewDhikrAuth(e.target.value)}
                    placeholder="درجة الصحة"
                    className="bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={newDhikrCat}
                    onChange={(e) => setNewDhikrCat(e.target.value as DhikrCategory)}
                    className="bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs cursor-pointer"
                  >
                    <option value="morning">Morning</option>
                    <option value="evening">Evening</option>
                    <option value="sleep">Sleep</option>
                    <option value="post_prayer">Post-Prayer</option>
                    <option value="quranic_dua">Quranic Dua</option>
                    <option value="general_dua">General Dua</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDhikrReviewed}
                      onChange={(e) => setNewDhikrReviewed(e.target.checked)}
                      className="accent-[#0D3B2E]"
                    />
                    <span>Reviewed & Approved for Publication</span>
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer"
                  >
                    Save Dhikr
                  </button>
                </div>
              </form>

              {/* Review Status Toggle List & Islamic Events Creator */}
              <div className="adaptive-grid-split">
                <div className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-2.5">
                  <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    Adhkar Review Status ({adhkar.length})
                  </h4>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pe-1">
                    {adhkar.slice(0, 12).map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#D4AF37]/10"
                      >
                        <span className="truncate flex-1">{d.arabic}</span>
                        <button
                          type="button"
                          onClick={() => onToggleDhikrReviewed(d.id)}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer shrink-0 ${
                            d.reviewed
                              ? 'bg-emerald-700 text-white'
                              : 'bg-amber-600 text-white'
                          }`}
                        >
                          {d.reviewed ? 'Published' : 'Pending'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleCreateEvent}
                  className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-3"
                >
                  <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    Islamic Calendar Events ({events.length})
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newEvTitleAr}
                      onChange={(e) => setNewEvTitleAr(e.target.value)}
                      placeholder="عنوان المناسبة"
                      className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={newEvTitleEn}
                      onChange={(e) => setNewEvTitleEn(e.target.value)}
                      placeholder="Event Title"
                      className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={newEvMonth}
                      onChange={(e) => setNewEvMonth(Number(e.target.value))}
                      placeholder="Hijri Month"
                      className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs font-clock"
                    />
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={newEvDay}
                      onChange={(e) => setNewEvDay(Number(e.target.value))}
                      placeholder="Hijri Day"
                      className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs font-clock"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer"
                  >
                    Add Islamic Event
                  </button>
                </form>
              </div>

              {/* Audio Licensing Registry & Immutable Audit Log */}
              <div className="adaptive-grid-split">
                <div className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-2">
                  <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    Audio Attribution & Licensing Registry
                  </h4>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 text-xs">
                    {[...MUEZZINS, ...AUTHENTIC_AUDIO_SOURCES].map((item) => (
                      <div key={item.id} className="py-1 border-b border-[#D4AF37]/10">
                        <div className="font-semibold">
                          {settings.language === 'ar' ? item.nameAr : item.nameEn}
                        </div>
                        <div className="text-[#0D3B2E]/65 dark:text-white/65">
                          {item.attribution} · {item.license}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 space-y-2">
                  <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    Administrative Audit Log ({auditLogs.length})
                  </h4>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 text-xs font-clock">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="py-1 border-b border-[#D4AF37]/10">
                        <div>
                          {log.timestamp.slice(0, 19).replace('T', ' ')} · {log.action}
                        </div>
                        <div className="text-[#0D3B2E]/70 dark:text-white/70 font-ui">
                          {log.target}: {log.details}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
