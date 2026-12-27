import React from 'react';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Headphones,
  HeartHandshake,
  Library,
  MapPin,
  Moon,
  Play,
  Settings,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Tv,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  AppTab,
  CalculatedPrayers,
  CityLocation,
  DhikrItem,
  LanguageCode,
  MuezzinItem,
  PrayerName,
} from '../types';
import {SUPPORTED_LANGUAGES, type UILabels} from '../utils/i18n';
import {
  formatClockWithSeconds,
  formatGregorianDate,
  formatHijriDate,
  WORLD_CITIES,
} from '../utils/prayerEngine';
import {getLocalHourInTimezone, getTimePeriodForHour, type CuratedDailyAyah} from '../utils/tvDhikr';
import {getAppBackground} from '../utils/backgrounds';

interface DashboardViewProps {
  now: Date;
  settings: AppSettings;
  labels: UILabels;
  prayers: CalculatedPrayers;
  ayahOfTheDay: CuratedDailyAyah;
  featuredDhikr: DhikrItem;
  selectedMuezzin: MuezzinItem;
  favoriteDhikrIds: string[];
  isArabicLayout: boolean;
  onNavigate: (
    tab: AppTab,
    params?: {surah?: number; ayah?: number; openReciters?: boolean}
  ) => void;
  onCityChange: (city: CityLocation) => void;
  onDetectLocation: () => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onPlayAyahAudio: () => void;
  onPreviewMuezzin: () => void;
  onToggleFavoriteDhikr: (id: string) => void;
}

const PRAYER_ICONS: Record<PrayerName, React.ReactNode> = {
  fajr: <Sunrise className="w-5 h-5 text-[#CFA33E]" />,
  dhuhr: <Sun className="w-5 h-5 text-[#CFA33E]" />,
  asr: <Sun className="w-5 h-5 text-[#B8862D]" />,
  maghrib: <Sunset className="w-5 h-5 text-[#CFA33E]" />,
  isha: <Moon className="w-5 h-5 text-[#134E3D] dark:text-[#E5C364]" />,
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  now,
  settings,
  labels,
  prayers,
  ayahOfTheDay,
  featuredDhikr,
  selectedMuezzin,
  favoriteDhikrIds,
  isArabicLayout,
  onNavigate,
  onCityChange,
  onDetectLocation,
  onLanguageChange,
  onToggleTheme,
  onPlayAyahAudio,
  onPreviewMuezzin,
  onToggleFavoriteDhikr,
}) => {
  const clock = formatClockWithSeconds(now, settings.location.timezone, settings.clock24h);
  const hijri = formatHijriDate(now, settings.location.timezone, settings.language);
  const gregorian = formatGregorianDate(now, settings.location.timezone, settings.language);

  const localHour = getLocalHourInTimezone(now, settings.location.timezone);
  const period = getTimePeriodForHour(localHour);
  const periodTitle =
    period === 'morning'
      ? labels.morningAdhkar
      : period === 'evening'
      ? labels.eveningAdhkar
      : period === 'night'
      ? labels.nightAdhkar
      : labels.daytimeAdhkar;

  const ChevronIcon = isArabicLayout ? ChevronLeft : ChevronRight;
  const isFavDhikr = favoriteDhikrIds.includes(featuredDhikr.id);

  const activeBackground = getAppBackground(settings.backgroundId);

  return (
    <div className="adaptive-page">
      {/* Upper Panoramic Hero Banner synced with Islamic Background Gallery */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/30 shadow-md min-h-[clamp(190px,22vw,260px)] flex flex-col justify-between">
        <img
          src={activeBackground.img}
          alt={settings.language === 'ar' ? activeBackground.labelAr : activeBackground.labelEn}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-b sm:bg-gradient-to-r from-[#07231B]/92 via-[#0D3B2E]/72 to-[#07231B]/92" />

        {/* Top utility bar inside banner */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 px-3.5 sm:px-6 pt-3 sm:pt-4">
          <div className="text-xs text-[#FBF8F1]/95 font-medium min-w-0 leading-snug break-words">
            <span>{settings.language === 'ar' ? settings.location.nameAr : settings.location.nameEn}</span>
            <span className="mx-1.5 text-[#E5C364]">·</span>
            <span className="text-[#E5C364]/95">{settings.method}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <select
              aria-label="Language selector"
              value={settings.language}
              onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
              className="bg-[#07231B]/80 text-[#FBF8F1] border border-[#D4AF37]/40 rounded-lg px-2 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C364] cursor-pointer min-h-[36px]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-1.5 sm:p-2 rounded-lg bg-[#07231B]/80 text-[#E5C364] border border-[#D4AF37]/30 hover:bg-[#0D3B2E] transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tv')}
              aria-label={labels.navTv}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#07231B]/80 text-[#FBF8F1] border border-[#D4AF37]/30 hover:bg-[#0D3B2E] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-w-[36px] min-h-[36px]"
            >
              <Tv className="w-3.5 h-3.5 text-[#E5C364] shrink-0" />
              <span className="hidden sm:inline">{labels.navTv}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label={labels.navSettings}
              className="p-1.5 sm:p-2 rounded-lg bg-[#07231B]/80 text-[#FBF8F1] border border-[#D4AF37]/30 hover:bg-[#0D3B2E] transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Hero Content: Brand Lockup (Start/Right in RTL) & Digital Clock (End/Left in RTL) */}
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-3 sm:gap-4 px-3.5 sm:px-6 pb-4 sm:pb-5 pt-3 sm:pt-4">
          {/* Ornamental Brand Lockup */}
          <div className="text-start min-w-0">
            <h1 className="font-quran text-[clamp(2rem,3.6vw,3.25rem)] leading-tight font-bold text-[#E5C364] drop-shadow-sm">
              حِصْنُ الوَقْت
            </h1>
            <p className="text-xs sm:text-sm tracking-[0.12em] sm:tracking-[0.18em] text-white/90 font-semibold mt-0.5">
              HISN AL-WAQT · {labels.appSubtitle}
            </p>
          </div>

          {/* Clock & Dates */}
          <div className="text-[#FBF8F1] space-y-1 sm:space-y-1.5 text-start md:text-end min-w-0">
            <div dir="ltr" className="inline-flex items-baseline gap-2">
              <span className="font-clock text-[clamp(2.25rem,3.5vw,3.25rem)] leading-none font-bold tracking-tight text-white">
                {clock.time}
              </span>
              {clock.period && (
                <span className="text-base sm:text-lg font-semibold text-[#E5C364]">{clock.period}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-[#FBF8F1]/90 md:justify-end">
              <span>{gregorian}</span>
              <span aria-hidden="true" className="text-[#E5C364]">·</span>
              <span className="font-semibold text-[#E5C364]">{hijri.full}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Wide Ivory Prayer Times Strip */}
      <section
        aria-label={labels.prayerTimesTitle}
        className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 shadow-sm p-3.5 sm:p-5 space-y-3.5 sm:space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {labels.prayerTimesTitle}
            </h2>
            <span className="text-xs text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70">
              {labels.sunrise}:{' '}
              <span dir="ltr" className="font-clock inline-block">{prayers.sunriseFormatted}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto max-w-full">
            <div className="flex-1 sm:flex-initial flex items-center gap-1.5 bg-white dark:bg-[#08241C] border border-[#D4AF37]/35 rounded-xl px-2.5 sm:px-3 py-1.5 min-w-0 max-w-full min-h-[40px]">
              <MapPin className="w-4 h-4 text-[#0D3B2E] dark:text-[#E5C364] shrink-0" />
              <select
                aria-label="Select City"
                value={settings.location.id}
                onChange={(e) => {
                  if (e.target.value === '__auto__') {
                    onDetectLocation();
                    return;
                  }
                  const found = WORLD_CITIES.find((c) => c.id === e.target.value);
                  if (found) onCityChange(found);
                }}
                className="w-full sm:w-auto bg-transparent text-xs sm:text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none cursor-pointer min-w-0 sm:max-w-[280px]"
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

            <button
              type="button"
              onClick={onDetectLocation}
              aria-label="Detect my location"
              title={
                settings.language === 'ar'
                  ? 'تحديد منطقتي تلقائياً'
                  : 'Auto-Detect My Region'
              }
              className="px-3 py-2 rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/35 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#F3ECD9] dark:hover:bg-[#134E3D] transition-colors cursor-pointer min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {settings.language === 'ar' ? 'منطقتي تلقائياً' : 'My Region'}
              </span>
            </button>
          </div>
        </div>

        {/* 5 Prayers + Next Prayer Countdown */}
        <div className="adaptive-dashboard-prayers">
          {/* Next Prayer Highlight Card */}
          <div className="adaptive-next-prayer rounded-xl bg-gradient-to-br from-[#134E3D] to-[#0D3B2E] text-white p-3.5 sm:p-4 flex flex-col justify-between text-start border border-[#D4AF37]/40 shadow-sm min-w-0">
            <div className="text-[11px] font-semibold text-[#E5C364]">{labels.nextPrayer}</div>
            <div className="text-lg font-bold mt-0.5">{labels.prayers[prayers.nextPrayer]}</div>
            <div className="text-start mt-1">
              <span dir="ltr" className="inline-block font-clock text-xl font-bold text-[#FBF8F1] tracking-wider">
                {prayers.countdownText}
              </span>
            </div>
            {prayers.activeIqamahPrayer && (
              <div className="text-[11px] text-[#E5C364] mt-1 font-clock">
                {labels.iqamahIn} <span dir="ltr" className="inline-block">{prayers.iqamahRemainingText}</span>
              </div>
            )}
          </div>

          {prayers.prayers.map((entry) => {
            const isNext = entry.key === prayers.nextPrayer;
            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => onNavigate('prayer')}
                className={`rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                  isNext
                    ? 'bg-[#E5EFE4] dark:bg-[#17513E] border-[#1A634E] dark:border-[#E5C364]'
                    : 'bg-white/80 dark:bg-[#0A2920] border-[#D4AF37]/20 hover:border-[#D4AF37]/60'
                }`}
              >
                {PRAYER_ICONS[entry.key]}
                <span className="text-sm font-bold text-[#0D3B2E] dark:text-[#FBF8F1]">
                  {labels.prayers[entry.key]}
                </span>
                <span dir="ltr" className="font-clock text-sm font-semibold text-[#134E3D] dark:text-[#E5C364]">
                  {entry.formatted}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Central Adaptive Feature Cards */}
      <section className="adaptive-dashboard-features items-stretch">
        {/* Card 1: Ayah of the Day */}
        <article className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 overflow-hidden flex flex-col justify-between shadow-sm min-w-0">
          <div className="p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#CFA33E]" />
                <span>{labels.ayahOfTheDay}</span>
              </h3>
              <span className="text-xs text-[#0D3B2E]/65 dark:text-[#FBF8F1]/65">
                {settings.language === 'ar' ? ayahOfTheDay.surahNameAr : ayahOfTheDay.surahNameEn} · {ayahOfTheDay.ayah}
              </span>
            </div>

            <p className="font-quran text-2xl leading-loose text-[#0D3B2E] dark:text-[#FBF8F1] text-center py-2">
              ﴿ {ayahOfTheDay.arabic} ﴾
            </p>

            {settings.language !== 'ar' && (
              <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                {ayahOfTheDay.translationEn}
              </p>
            )}
          </div>

          <div className="px-5 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-[#D4AF37]/15">
            <button
              type="button"
              onClick={onPlayAyahAudio}
              aria-label={labels.listen}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{labels.listen}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate('quran', {surah: ayahOfTheDay.surah, ayah: ayahOfTheDay.ayah})
              }
              className="flex items-center gap-1 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] hover:underline cursor-pointer"
            >
              <span>{labels.readInMushaf}</span>
              <ChevronIcon className="w-4 h-4" />
            </button>
          </div>
        </article>

        {/* Card 2: Complete Holy Quran */}
        <article className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/40 min-h-[240px] flex flex-col justify-between shadow-sm min-w-0">
          <img
            src="/src/assets/images/quran_rehal_featured_1797345408516.jpg"
            alt="Holy Quran on carved wooden stand"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07231B] via-[#07231B]/65 to-[#07231B]/65" />

          <div className="relative z-10 p-5 text-center space-y-1.5">
            <h3 className="text-xl font-bold text-[#E5C364]">{labels.holyQuran}</h3>
            <p className="text-xs text-[#FBF8F1]/90">{labels.readFullQuran}</p>
            {settings.khatmahBookmark && (
              <p className="text-[11px] text-[#E5C364]/90">
                آخر قراءة: سورة {settings.khatmahBookmark.surah} · آية {settings.khatmahBookmark.ayah}
              </p>
            )}
          </div>

          <div className="relative z-10 p-5 flex justify-center">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  'quran',
                  settings.khatmahBookmark
                    ? {surah: settings.khatmahBookmark.surah, ayah: settings.khatmahBookmark.ayah}
                    : undefined
                )
              }
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E5C364] to-[#CFA33E] text-[#0D3B2E] font-bold text-sm hover:brightness-105 transition-all cursor-pointer shadow-md flex items-center gap-2 whitespace-nowrap"
            >
              <span>{labels.startReading}</span>
              <ChevronIcon className="w-4 h-4" />
            </button>
          </div>
        </article>

        {/* Card 3: Time-Appropriate Adhkar */}
        <article className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/30 min-h-[240px] flex flex-col justify-between shadow-sm min-w-0">
          <img
            src="/src/assets/images/adhkar_morning_meadow_1797345410160.jpg"
            alt="Tranquil dawn meadow"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAF6EC]/92 via-[#FAF6EC]/85 to-[#0D3B2E]/85 dark:from-[#0D3227]/92 dark:via-[#0D3227]/88 dark:to-[#07231B]/95" />

          <div className="relative z-10 p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {periodTitle}
              </h3>
              <button
                type="button"
                onClick={() => onToggleFavoriteDhikr(featuredDhikr.id)}
                aria-label="Toggle favorite dhikr"
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <Star
                  className={`w-4 h-4 ${
                    isFavDhikr ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#0D3B2E]/60 dark:text-white/60'
                  }`}
                />
              </button>
            </div>
            <p dir="rtl" className="font-adhkar text-xl leading-relaxed text-[#0D3B2E] dark:text-[#FBF8F1] line-clamp-3">
              {featuredDhikr.arabic}
            </p>
            <p className="text-xs text-[#0D3B2E]/70 dark:text-[#E5C364]/90">
              {featuredDhikr.source} · {featuredDhikr.authenticity}
            </p>
          </div>

          <div className="relative z-10 px-5 pb-4 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('adhkar')}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0D3B2E] text-xs font-bold hover:bg-[#e5c364] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{labels.viewMore}</span>
              <ChevronIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>
      </section>

      {/* Bottom Adaptive Quick Access & Selected Muezzin Strip */}
      <section className="adaptive-dashboard-quick">
        {/* Selected Muezzin Card */}
        <div className="rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/40 p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <div className="text-xs text-[#E5C364] font-semibold">{labels.selectedMuezzin}</div>
            <div className="text-sm sm:text-base font-bold mt-1 leading-snug">
              {settings.language === 'ar' ? selectedMuezzin.nameAr : selectedMuezzin.nameEn}
            </div>
            <div className="text-xs text-white/75 mt-0.5 leading-snug">
              {settings.language === 'ar' ? selectedMuezzin.locationAr : selectedMuezzin.locationEn}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPreviewMuezzin}
              className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#165946] hover:bg-[#1D6B55] text-xs font-semibold text-[#E5C364] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>{labels.previewListen}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prayer')}
              className="px-3 py-2 rounded-xl border border-[#D4AF37]/30 hover:bg-white/10 text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              {labels.changeMuezzin}
            </button>
          </div>
        </div>

        {/* 5 Adaptive Ivory Navigation Tiles (no cramped label truncation) */}
        <div className="adaptive-quick-tiles">
          <button
            type="button"
            onClick={() => onNavigate('quran', {openReciters: true})}
            className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-4 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer min-w-0"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] leading-snug">
                <Headphones className="w-4 h-4 text-[#CFA33E] shrink-0" />
                <span>
                  {settings.language === 'ar' ? 'القراء والتلاوات' : labels.navRecitations}
                </span>
              </div>
              <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/80 leading-snug">
                {labels.recitationsSub}
              </p>
            </div>
            <ChevronIcon className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#E5C364] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('adhkar')}
            className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-4 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer min-w-0"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] leading-snug">
                <HeartHandshake className="w-4 h-4 text-[#CFA33E] shrink-0" />
                <span>{labels.adhkarLibrary}</span>
              </div>
              <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70 leading-snug">
                {labels.adhkarLibrarySub}
              </p>
            </div>
            <ChevronIcon className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#E5C364] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tasbeeh_audio')}
            className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-4 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer min-w-0"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] leading-snug">
                <Volume2 className="w-4 h-4 text-[#CFA33E] shrink-0" />
                <span>{labels.navTasbeehAudio}</span>
              </div>
              <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70 leading-snug">
                {labels.tasbeehAudioSub}
              </p>
            </div>
            <ChevronIcon className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#E5C364] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-4 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer min-w-0"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] leading-snug">
                <Calendar className="w-4 h-4 text-[#CFA33E] shrink-0" />
                <span>{labels.navCalendar}</span>
              </div>
              <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70 leading-snug">
                {labels.islamicCalendarSub}
              </p>
            </div>
            <ChevronIcon className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#E5C364] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 hover:border-[#D4AF37] p-4 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer min-w-0"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364] leading-snug">
                <Library className="w-4 h-4 text-[#CFA33E] shrink-0" />
                <span>{labels.navLibrary}</span>
              </div>
              <p className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70 leading-snug">
                {settings.language === 'ar'
                  ? 'الحديث، التفسير وعلوم القرآن، والعقيدة'
                  : 'Hadith, Tafseer, Quran sciences & Aqeedah'}
              </p>
            </div>
            <ChevronIcon className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#E5C364] shrink-0" />
          </button>
        </div>
      </section>
    </div>
  );
};
