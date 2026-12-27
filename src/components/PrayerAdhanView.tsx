import React, {useEffect, useState} from 'react';
import {
  Bell,
  BellRing,
  Compass,
  MapPin,
  Play,
  Repeat,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ADHAN_SOUND_PRESETS,
  IQAMAH_CALLERS,
  IQAMAH_SOUND_PRESETS,
  MUEZZINS,
  TAKBEER_PRESETS,
} from '../data/audioCatalog';
import type {
  AdvanceAlertMinutes,
  AppSettings,
  CalculatedPrayers,
  CityLocation,
  IqamahCallerItem,
  MadhabId,
  MuezzinItem,
  PrayerMethodId,
  PrayerName,
  PrayerNotificationSoundId,
  TakbeerPreset,
  UserAudioTrack,
} from '../types';
import type {UILabels} from '../utils/i18n';
import {
  ADVANCE_ALERT_OPTIONS,
  CALCULATION_METHODS,
  IQAMAH_DELAY_OPTIONS,
  WORLD_CITIES,
} from '../utils/prayerEngine';

interface PrayerAdhanViewProps {
  settings: AppSettings;
  labels: UILabels;
  prayers: CalculatedPrayers;
  userTracks: UserAudioTrack[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDetectLocation: () => void;
  onPreviewMuezzin: (muezzin: MuezzinItem) => void;
  onPreviewIqamah: (caller: IqamahCallerItem) => void;
  onTestPrayerAlertSound: (prayer: PrayerName, kind?: 'advance' | 'adhan' | 'iqamah') => void;
  onPlayTakbeer: (preset: TakbeerPreset, loop: boolean) => void;
  onUploadUserAudio: (file: File, category: UserAudioTrack['category']) => void;
  onPlayUserTrack: (track: UserAudioTrack) => void;
}

export const PrayerAdhanView: React.FC<PrayerAdhanViewProps> = ({
  settings,
  labels,
  prayers,
  userTracks,
  notificationPermission,
  onRequestNotificationPermission,
  onUpdateSettings,
  onDetectLocation,
  onPreviewMuezzin,
  onPreviewIqamah,
  onTestPrayerAlertSound,
  onPlayTakbeer,
  onUploadUserAudio,
  onPlayUserTrack,
}) => {
  const [customLat, setCustomLat] = useState(String(settings.location.latitude));
  const [customLng, setCustomLng] = useState(String(settings.location.longitude));
  const [customName, setCustomName] = useState(settings.location.nameEn);
  const [takbeerLoop, setTakbeerLoop] = useState(true);
  const [muezzinQuery, setMuezzinQuery] = useState('');
  const [muezzinRegion, setMuezzinRegion] = useState<'all' | 'makkah' | 'madinah' | 'other'>('all');

  useEffect(() => {
    setCustomLat(String(settings.location.latitude));
    setCustomLng(String(settings.location.longitude));
    setCustomName(
      settings.language === 'ar' ? settings.location.nameAr : settings.location.nameEn
    );
  }, [
    settings.language,
    settings.location.latitude,
    settings.location.longitude,
    settings.location.nameAr,
    settings.location.nameEn,
  ]);

  const selectedMuezzin =
    MUEZZINS.find((m) => m.id === settings.selectedMuezzinId) || MUEZZINS[0];

  const selectedIqamah =
    IQAMAH_CALLERS.find((c) => c.id === settings.selectedIqamahId) || IQAMAH_CALLERS[0];

  const filteredMuezzins = MUEZZINS.filter((m) => {
    const loc = `${m.locationAr} ${m.locationEn} ${m.nameAr} ${m.nameEn}`.toLowerCase();
    const isMakkah = /مكة|makkah|الحرم المكي/.test(loc);
    const isMadinah = /المدينة|madinah|النبوي/.test(loc);
    if (muezzinRegion === 'makkah' && !isMakkah) return false;
    if (muezzinRegion === 'madinah' && !isMadinah) return false;
    if (muezzinRegion === 'other' && (isMakkah || isMadinah)) return false;

    const q = muezzinQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.nameAr.toLowerCase().includes(q) ||
      m.nameEn.toLowerCase().includes(q) ||
      m.locationAr.toLowerCase().includes(q) ||
      m.locationEn.toLowerCase().includes(q)
    );
  });

  const handleApplyCustomLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(customLat);
    const lng = Number(customLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return;
    }
    const customCity: CityLocation = {
      id: `custom-${lat.toFixed(2)}-${lng.toFixed(2)}`,
      nameAr: customName.trim() || 'موقع مخصص',
      nameEn: customName.trim() || 'Custom Location',
      countryAr: 'مخصص',
      countryEn: 'Custom',
      latitude: lat,
      longitude: lng,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      defaultMethod: settings.method,
    };
    onUpdateSettings({location: customCity});
  };

  const adhanUserTracks = userTracks.filter(
    (t) => t.category === 'adhan' || t.category === 'takbeer' || t.category === 'iqamah'
  );

  return (
    <div className="adaptive-page">
      {/* Worldwide Location & Prayer Calculation Settings */}
      <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {labels.navPrayer}
            </h2>
            <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/75">
              {settings.language === 'ar'
                ? 'حساب فلكي دقيق عبر Adhan.js بدون إنترنت · يُنصح بمطابقة التقويم المحلي لمدينتك'
                : 'Offline astronomical calculation via Adhan.js · Validate against trusted local Islamic authorities'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/45 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {settings.language === 'ar'
                    ? 'تفعيل إشعارات المتصفح'
                    : 'Enable Browser Alerts'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onDetectLocation}
              className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>
                {settings.language === 'ar' ? 'تحديد موقعي تلقائياً (GPS)' : 'Detect My Location'}
              </span>
            </button>
          </div>
        </div>

        <div className="adaptive-grid-compact">
          <div>
            <label className="block text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] mb-1">
              {settings.language === 'ar' ? 'المنطقة / التوقيت' : 'Region / Timing'}
            </label>
            <div className="flex items-center gap-2 bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl px-3 py-2">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <select
                aria-label="Region selector"
                value={settings.location.id}
                onChange={(e) => {
                  if (e.target.value === '__auto__') {
                    onDetectLocation();
                    return;
                  }
                  const found = WORLD_CITIES.find((c) => c.id === e.target.value);
                  if (found) {
                    onUpdateSettings({location: found, method: found.defaultMethod});
                    setCustomLat(String(found.latitude));
                    setCustomLng(String(found.longitude));
                    setCustomName(settings.language === 'ar' ? found.nameAr : found.nameEn);
                  }
                }}
                className="w-full bg-transparent text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none cursor-pointer"
              >
                {WORLD_CITIES.map((city) => (
                  <option key={city.id} value={city.id}>
                    {settings.language === 'ar' ? city.nameAr : city.nameEn}
                  </option>
                ))}
                {!WORLD_CITIES.some((c) => c.id === settings.location.id) && (
                  <option value={settings.location.id}>
                    {settings.language === 'ar' ? settings.location.nameAr : settings.location.nameEn}
                  </option>
                )}
                <option value="__auto__">
                  {settings.language === 'ar'
                    ? 'تحديد منطقتي تلقائياً (موقعي الحالي)'
                    : 'Auto-Detect My Region'}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] mb-1">
              {settings.language === 'ar' ? 'طريقة الحساب المعتمدة' : 'Calculation Method'}
            </label>
            <select
              value={settings.method}
              onChange={(e) => onUpdateSettings({method: e.target.value as PrayerMethodId})}
              className="w-full bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none cursor-pointer"
            >
              {CALCULATION_METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {settings.language === 'ar' ? m.nameAr : m.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] mb-1">
              {settings.language === 'ar' ? 'مذهب صلاة العصر' : 'Asr Juristic Method'}
            </label>
            <select
              value={settings.madhab}
              onChange={(e) => onUpdateSettings({madhab: e.target.value as MadhabId})}
              className="w-full bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none cursor-pointer"
            >
              <option value="shafi">
                {settings.language === 'ar' ? 'الجمهور (الشافعي/المالكي/الحنبلي)' : 'Standard (Shafi, Maliki, Hanbali)'}
              </option>
              <option value="hanafi">
                {settings.language === 'ar' ? 'المذهب الحنفي' : 'Hanafi'}
              </option>
            </select>
          </div>
        </div>

        {/* Manual Coordinates Form */}
        <form onSubmit={handleApplyCustomLocation} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[#D4AF37]/15">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="City name"
            className="bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs text-[#0D3B2E] dark:text-[#FBF8F1]"
          />
          <input
            type="number"
            step="0.0001"
            value={customLat}
            onChange={(e) => setCustomLat(e.target.value)}
            placeholder="Latitude"
            className="bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs font-clock text-[#0D3B2E] dark:text-[#FBF8F1]"
          />
          <input
            type="number"
            step="0.0001"
            value={customLng}
            onChange={(e) => setCustomLng(e.target.value)}
            placeholder="Longitude"
            className="bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 rounded-xl px-3 py-2 text-xs font-clock text-[#0D3B2E] dark:text-[#FBF8F1]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0D3B2E] text-xs font-bold hover:bg-[#e5c364] cursor-pointer"
          >
            {settings.language === 'ar' ? 'تطبيق الإحداثيات' : 'Apply Coordinates'}
          </button>
        </form>

        {/* Per-Prayer Time Table + Offsets + Adhan & Iqamah Custom Alerts */}
        <div className="adaptive-grid-prayer-settings pt-2">
          {prayers.prayers.map((entry) => {
            const prayerKey: PrayerName = entry.key;
            const offset = settings.offsets[prayerKey];
            const enabled = settings.prayerAdhanEnabled[prayerKey];
            const advanceMin = settings.prayerAdvanceMinutes?.[prayerKey] ?? 0;
            const adhanSoundId = settings.prayerNotificationSound?.[prayerKey] ?? 'default_muezzin';
            const iqamahMin = settings.iqamahMinutes?.[prayerKey] ?? 15;
            const iqamahSoundId = settings.prayerIqamahSound?.[prayerKey] ?? 'iqamah:iqamah_hadrawi';

            return (
              <div
                key={prayerKey}
                className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-3.5 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#0D3B2E] dark:text-[#FBF8F1]">
                      {labels.prayers[prayerKey]}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          prayerAdhanEnabled: {
                            ...settings.prayerAdhanEnabled,
                            [prayerKey]: !enabled,
                          },
                        })
                      }
                      aria-label={`Toggle Adhan alert for ${prayerKey}`}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        enabled
                          ? 'bg-[#0D3B2E] text-[#E5C364]'
                          : 'bg-black/5 dark:bg-white/10 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div dir="ltr" className="font-clock text-xl font-bold text-[#134E3D] dark:text-[#E5C364]">
                    {entry.formatted}
                  </div>

                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80">
                      {settings.language === 'ar' ? 'تعديل (د):' : 'Offset:'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            offsets: {...settings.offsets, [prayerKey]: offset - 1},
                          })
                        }
                        className="w-6 h-6 rounded bg-[#EFE7D4] dark:bg-[#134E3D] text-[#0D3B2E] dark:text-[#FBF8F1] font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span dir="ltr" className="font-clock w-8 text-center text-[#0D3B2E] dark:text-[#FBF8F1]">
                        {offset > 0 ? `+${offset}` : offset}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            offsets: {...settings.offsets, [prayerKey]: offset + 1},
                          })
                        }
                        className="w-6 h-6 rounded bg-[#EFE7D4] dark:bg-[#134E3D] text-[#0D3B2E] dark:text-[#FBF8F1] font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Granular Advance Alert, Adhan Sound & Iqamah Sound per Prayer */}
                <div className="pt-2 border-t border-[#D4AF37]/15 space-y-2">
                  <div>
                    <label
                      htmlFor={`prayer-advance-${prayerKey}`}
                      className="block text-[11px] font-semibold text-[#0D3B2E]/80 dark:text-[#E5C364] mb-0.5"
                    >
                      {settings.language === 'ar' ? 'التنبيه قبل الصلاة' : 'Pre-Prayer Alert'}
                    </label>
                    <select
                      id={`prayer-advance-${prayerKey}`}
                      aria-label={`${labels.prayers[prayerKey]} advance alert`}
                      value={advanceMin}
                      disabled={!enabled}
                      onChange={(e) =>
                        onUpdateSettings({
                          prayerAdvanceMinutes: {
                            ...settings.prayerAdvanceMinutes,
                            [prayerKey]: Number(e.target.value) as AdvanceAlertMinutes,
                          },
                        })
                      }
                      className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] disabled:opacity-50 cursor-pointer"
                    >
                      {ADVANCE_ALERT_OPTIONS.map((mins) => (
                        <option key={mins} value={mins}>
                          {mins === 0
                            ? settings.language === 'ar'
                              ? 'عند الأذان فقط'
                              : 'At prayer time only'
                            : settings.language === 'ar'
                            ? `قبل ${mins} دقيقة`
                            : `${mins} min before`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`prayer-sound-${prayerKey}`}
                      className="block text-[11px] font-semibold text-[#0D3B2E]/80 dark:text-[#E5C364] mb-0.5"
                    >
                      {settings.language === 'ar' ? 'نغمة الأذان' : 'Adhan Sound'}
                    </label>
                    <select
                      id={`prayer-sound-${prayerKey}`}
                      aria-label={`${labels.prayers[prayerKey]} notification sound`}
                      value={adhanSoundId}
                      disabled={!enabled}
                      onChange={(e) =>
                        onUpdateSettings({
                          prayerNotificationSound: {
                            ...settings.prayerNotificationSound,
                            [prayerKey]: e.target.value as PrayerNotificationSoundId,
                          },
                        })
                      }
                      className="w-full min-w-0 bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] disabled:opacity-50 cursor-pointer"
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

                  <div>
                    <label
                      htmlFor={`prayer-iqamah-delay-${prayerKey}`}
                      className="block text-[11px] font-semibold text-[#0D3B2E]/80 dark:text-[#E5C364] mb-0.5"
                    >
                      {settings.language === 'ar' ? 'توقيت الإقامة' : 'Iqamah Offset'}
                    </label>
                    <select
                      id={`prayer-iqamah-delay-${prayerKey}`}
                      aria-label={`${labels.prayers[prayerKey]} iqamah delay`}
                      value={iqamahMin}
                      disabled={!enabled}
                      onChange={(e) =>
                        onUpdateSettings({
                          iqamahMinutes: {
                            ...settings.iqamahMinutes,
                            [prayerKey]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] disabled:opacity-50 cursor-pointer"
                    >
                      {IQAMAH_DELAY_OPTIONS.map((mins) => (
                        <option key={mins} value={mins}>
                          {settings.language === 'ar'
                            ? `بعد ${mins} دقيقة`
                            : `${mins} min after Adhan`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`prayer-iqamah-sound-${prayerKey}`}
                      className="block text-[11px] font-semibold text-[#0D3B2E]/80 dark:text-[#E5C364] mb-0.5"
                    >
                      {settings.language === 'ar' ? 'نغمة الإقامة' : 'Iqamah Sound'}
                    </label>
                    <select
                      id={`prayer-iqamah-sound-${prayerKey}`}
                      aria-label={`${labels.prayers[prayerKey]} iqamah sound`}
                      value={iqamahSoundId}
                      disabled={!enabled}
                      onChange={(e) =>
                        onUpdateSettings({
                          prayerIqamahSound: {
                            ...settings.prayerIqamahSound,
                            [prayerKey]: e.target.value as PrayerNotificationSoundId,
                          },
                        })
                      }
                      className="w-full min-w-0 bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] disabled:opacity-50 cursor-pointer"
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

                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      disabled={!enabled || adhanSoundId === 'silent'}
                      onClick={() => onTestPrayerAlertSound(prayerKey, 'adhan')}
                      className="py-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#FAF6EC] dark:bg-[#0D3227] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-[11px] font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{settings.language === 'ar' ? 'تجربة الأذان' : 'Adhan'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!enabled || iqamahSoundId === 'silent'}
                      onClick={() => onTestPrayerAlertSound(prayerKey, 'iqamah')}
                      className="py-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#FAF6EC] dark:bg-[#0D3227] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-[11px] font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{settings.language === 'ar' ? 'تجربة الإقامة' : 'Iqamah'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Single Selected Muezzin Section */}
      <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {labels.selectedMuezzin}:{' '}
              {settings.language === 'ar' ? selectedMuezzin.nameAr : selectedMuezzin.nameEn}
              <span className="text-xs font-semibold opacity-80 ms-2">
                ({settings.language === 'ar' ? `${MUEZZINS.length} مؤذناً متاحاً` : `${MUEZZINS.length} Muezzins`})
              </span>
            </h3>
            <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75">
              {labels.fixedMuezzinNote}
            </p>
          </div>

          <label className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer hover:bg-[#134E3D] flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>
              {settings.language === 'ar' ? '+ رفع أذان من جهازي' : '+ Upload Custom Adhan'}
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

        {/* Muezzin Search & Region Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {id: 'all', labelAr: `الكل (${MUEZZINS.length})`, labelEn: `All (${MUEZZINS.length})`},
                {id: 'makkah', labelAr: 'الحرم المكي', labelEn: 'Makkah'},
                {id: 'madinah', labelAr: 'الحرم النبوي', labelEn: 'Madinah'},
                {id: 'other', labelAr: 'مشايخ ومؤذنون', labelEn: 'International'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMuezzinRegion(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  muezzinRegion === tab.id
                    ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                    : 'bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/25 hover:border-[#D4AF37]/60'
                }`}
              >
                {settings.language === 'ar' ? tab.labelAr : tab.labelEn}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={muezzinQuery}
            onChange={(e) => setMuezzinQuery(e.target.value)}
            aria-label={settings.language === 'ar' ? 'بحث في المؤذنين' : 'Search Muezzins'}
            placeholder={
              settings.language === 'ar' ? 'ابحث باسم المؤذن أو المسجد...' : 'Search by Muezzin or mosque...'
            }
            className="w-full sm:w-64 bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl px-3 py-1.5 text-xs text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          />
        </div>

        <div className="adaptive-grid-books">
          {filteredMuezzins.map((m) => {
            const isSelected = m.id === settings.selectedMuezzinId;
            return (
              <div
                key={m.id}
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#0D3B2E] text-[#FBF8F1] border-[#D4AF37]'
                    : 'bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/25'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm">
                    {settings.language === 'ar' ? m.nameAr : m.nameEn}
                  </div>
                  <div
                    className={`text-xs ${
                      isSelected ? 'text-[#E5C364]' : 'text-[#0D3B2E]/70 dark:text-[#FBF8F1]/80'
                    }`}
                  >
                    {settings.language === 'ar' ? m.locationAr : m.locationEn}
                  </div>
                  <div
                    className={`text-[11px] ${
                      isSelected ? 'text-white/85' : 'text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70'
                    }`}
                  >
                    {m.attribution} · {m.license}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({selectedMuezzinId: m.id})}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#0D3B2E]'
                        : 'bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D]'
                    }`}
                  >
                    {isSelected
                      ? settings.language === 'ar'
                        ? 'المؤذن المعتمد'
                        : 'Active Muezzin'
                      : settings.language === 'ar'
                      ? 'اعتماد للصلوات الخمس'
                      : 'Select for All 5 Prayers'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onPreviewMuezzin(m)}
                    aria-label={`Preview ${m.nameEn}`}
                    className="px-3 py-2 rounded-lg border border-[#D4AF37]/40 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{labels.previewListen}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7-Sheikh Iqamah Callers Section */}
      <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {settings.language === 'ar' ? 'الإقامة المختارة:' : 'Selected Iqamah:'}{' '}
              {settings.language === 'ar' ? selectedIqamah.nameAr : selectedIqamah.nameEn}
              <span className="text-xs font-semibold opacity-80 ms-2">
                ({settings.language === 'ar' ? `${IQAMAH_CALLERS.length} أصوات إقامة متاحة` : `${IQAMAH_CALLERS.length} Iqamah Callers`})
              </span>
            </h3>
            <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75">
              {settings.language === 'ar'
                ? 'تُعتمد الإقامة المختارة تلقائياً بعد انتهاء مدة الانتظار لكل صلاة، مع إمكانية تخصيص صوت مختلف لكل صلاة.'
                : 'Your chosen Iqamah call plays automatically after each prayer countdown.'}
            </p>
          </div>

          <label className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer hover:bg-[#134E3D] flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>
              {settings.language === 'ar' ? '+ رفع صوت إقامة من جهازي' : '+ Upload Custom Iqamah'}
            </span>
            <input
              type="file"
              accept="audio/mp3,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadUserAudio(f, 'iqamah');
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="adaptive-grid-books">
          {IQAMAH_CALLERS.map((caller) => {
            const isSelected = caller.id === (settings.selectedIqamahId || IQAMAH_CALLERS[0].id);
            return (
              <div
                key={caller.id}
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#0D3B2E] text-[#FBF8F1] border-[#D4AF37]'
                    : 'bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/25'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm">
                    {settings.language === 'ar' ? caller.nameAr : caller.nameEn}
                  </div>
                  <div
                    className={`text-xs ${
                      isSelected ? 'text-[#E5C364]' : 'text-[#0D3B2E]/70 dark:text-[#FBF8F1]/80'
                    }`}
                  >
                    {settings.language === 'ar' ? caller.locationAr : caller.locationEn}
                  </div>
                  <div
                    className={`text-[11px] ${
                      isSelected ? 'text-white/85' : 'text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70'
                    }`}
                  >
                    {settings.language === 'ar' ? caller.styleNoteAr : caller.styleNoteEn}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({selectedIqamahId: caller.id})}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#0D3B2E]'
                        : 'bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D]'
                    }`}
                  >
                    {isSelected
                      ? settings.language === 'ar'
                        ? 'الإقامة المعتمدة'
                        : 'Active Iqamah'
                      : settings.language === 'ar'
                      ? 'اعتماد للإقامة'
                      : 'Select Iqamah'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onPreviewIqamah(caller)}
                    aria-label={`Preview ${caller.nameEn}`}
                    className="px-3 py-2 rounded-lg border border-[#D4AF37]/40 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{labels.previewListen}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Takbeerat Eid & Hajj Section */}
      <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
              <Volume2 className="w-5 h-5" />
              <span>
                {settings.language === 'ar'
                  ? 'تكبيرات العيد وتلبية الحج'
                  : 'Eid Takbeerat & Hajj Talbiyah'}
              </span>
            </h3>
            <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/75">
              {settings.language === 'ar'
                ? 'تشغيل متواصل بصيغ الحرم المكي والنبوي أو من ملفاتك المحلية'
                : 'Continuous Takbeerat playback for Masjid al-Haram & Masjid an-Nabawi'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTakbeerLoop((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                takbeerLoop
                  ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                  : 'border-[#D4AF37]/40 text-[#0D3B2E] dark:text-[#FBF8F1]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? 'تكرار متواصل' : 'Loop'}</span>
            </button>

            <label className="px-3 py-2 rounded-xl border border-[#D4AF37]/40 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] cursor-pointer hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? '+ رفع تكبيرات' : '+ Upload Takbeer'}</span>
              <input
                type="file"
                accept="audio/mp3,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadUserAudio(f, 'takbeer');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        <div className="adaptive-grid-cards">
          {TAKBEER_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                  {settings.language === 'ar' ? preset.titleAr : preset.titleEn}
                </div>
                <p dir="rtl" className="font-adhkar text-lg text-[#0D3B2E] dark:text-[#FBF8F1]">
                  {preset.phrases.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onPlayTakbeer(preset, takbeerLoop)}
                className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{labels.play}</span>
              </button>
            </div>
          ))}
        </div>

        {adhanUserTracks.length > 0 && (
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {settings.language === 'ar'
                ? 'ملفات الأذان والتكبيرات المرفوعة محلياً:'
                : 'Uploaded Local Adhan & Takbeer Audio:'}
            </h4>
            <div className="adaptive-grid-compact">
              {adhanUserTracks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold truncate">{t.title}</span>
                  <button
                    type="button"
                    onClick={() => onPlayUserTrack(t)}
                    className="px-3 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer"
                  >
                    {labels.play}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
