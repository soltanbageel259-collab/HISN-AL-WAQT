import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Home,
  ListMusic,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  RefreshCw,
  Settings,
  Square,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {TASBEEH_PHRASES} from '../data/audioCatalog';
import type {
  AppSettings,
  AppTab,
  CalculatedPrayers,
  DhikrItem,
  MuezzinItem,
  PrayerName,
  TasbeehPhraseItem,
} from '../types';
import type {UILabels} from '../utils/i18n';
import {
  formatClockWithSeconds,
  formatGregorianDate,
  formatHijriDate,
} from '../utils/prayerEngine';
import {getTvShowcasePool, selectRotatingDhikr} from '../utils/tvDhikr';
import {getAppBackground} from '../utils/backgrounds';

interface TVDisplayViewProps {
  now: Date;
  settings: AppSettings;
  labels: UILabels;
  prayers: CalculatedPrayers;
  allAdhkar: DhikrItem[];
  selectedMuezzin: MuezzinItem;
  activeSequentialDhikrId?: string;
  isSequentialPlaying?: boolean;
  sequentialPosition?: {index: number; total: number} | null;
  onExitTV: () => void;
  onNavigate: (tab: AppTab) => void;
  onToggleAutoSpeak: () => void;
  onStartSequentialAdhkar: (items: DhikrItem[], startIndex?: number) => void;
  onStepSequential: (delta: 1 | -1) => void;
  onStopSequential: () => void;
  onPlayDhikrAudio: (item: DhikrItem) => void;
  onPlayTasbeehPhrase: (phrase: TasbeehPhraseItem) => void;
  onPreviewMuezzin: () => void;
  isMobile?: boolean;
  isMobileLandscape?: boolean;
}

const TV_PRAYER_ICONS: Record<PrayerName, React.ReactNode> = {
  fajr: <Sunrise className="w-[clamp(1.15rem,1.4vw,1.9rem)] h-[clamp(1.15rem,1.4vw,1.9rem)] text-[#E5C364] shrink-0" />,
  dhuhr: <Sun className="w-[clamp(1.15rem,1.4vw,1.9rem)] h-[clamp(1.15rem,1.4vw,1.9rem)] text-[#E5C364] shrink-0" />,
  asr: <Sun className="w-[clamp(1.15rem,1.4vw,1.9rem)] h-[clamp(1.15rem,1.4vw,1.9rem)] text-[#D4AF37] shrink-0" />,
  maghrib: <Sunset className="w-[clamp(1.15rem,1.4vw,1.9rem)] h-[clamp(1.15rem,1.4vw,1.9rem)] text-[#E5C364] shrink-0" />,
  isha: <Moon className="w-[clamp(1.15rem,1.4vw,1.9rem)] h-[clamp(1.15rem,1.4vw,1.9rem)] text-[#E5C364] shrink-0" />,
};

export const TVDisplayView: React.FC<TVDisplayViewProps> = ({
  now,
  settings,
  labels,
  prayers,
  allAdhkar,
  selectedMuezzin,
  activeSequentialDhikrId,
  isSequentialPlaying,
  sequentialPosition,
  onExitTV,
  onNavigate,
  onToggleAutoSpeak,
  onStartSequentialAdhkar,
  onStepSequential,
  onStopSequential,
  onPlayTasbeehPhrase,
  onPreviewMuezzin,
  isMobile = false,
  isMobileLandscape = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tasbeehIndex, setTasbeehIndex] = useState(0);

  const currentTasbeeh =
    TASBEEH_PHRASES[(tasbeehIndex + Math.floor(now.getTime() / 15000)) % TASBEEH_PHRASES.length];

  const clock = formatClockWithSeconds(now, settings.location.timezone, settings.clock24h);
  const hijri = formatHijriDate(now, settings.location.timezone, settings.language);
  const gregorian = formatGregorianDate(now, settings.location.timezone, settings.language);

  const isPostPrayerWindow = Boolean(prayers.activeIqamahPrayer);
  const rotating = selectRotatingDhikr(allAdhkar, now, settings.location.timezone, {
    rotationSeconds: 20,
    isPostPrayerWindow,
  });

  const showcasePool = useMemo(
    () => getTvShowcasePool(allAdhkar, now, settings.location.timezone, isPostPrayerWindow),
    [allAdhkar, now, settings.location.timezone, isPostPrayerWindow]
  );

  const activeSequentialItem = useMemo(
    () =>
      activeSequentialDhikrId
        ? allAdhkar.find((d) => d.id === activeSequentialDhikrId) || null
        : null,
    [allAdhkar, activeSequentialDhikrId]
  );

  const displayedCenterDhikr = activeSequentialItem || rotating.item;

  const sideCategory =
    rotating.period === 'morning'
      ? 'morning'
      : rotating.period === 'evening'
      ? 'evening'
      : rotating.period === 'night'
      ? 'sleep'
      : 'general_dua';
  const sidePeriodTitle =
    rotating.period === 'morning'
      ? labels.morningAdhkar
      : rotating.period === 'evening'
      ? labels.eveningAdhkar
      : rotating.period === 'night'
      ? labels.nightAdhkar
      : labels.daytimeAdhkar;
  const sideAdhkarPool = allAdhkar.filter((d) => d.category === sideCategory && d.reviewed);
  const timeSideSample =
    sideAdhkarPool[rotating.slotIndex % Math.max(1, sideAdhkarPool.length)] || allAdhkar[0];
  const quranicDuas = allAdhkar.filter((d) => d.category === 'quranic_dua' && d.reviewed);
  const sideDua = quranicDuas[rotating.slotIndex % Math.max(1, quranicDuas.length)] || allAdhkar[0];

  // When TV continuous audio reading (tvAutoSpeak) is enabled, play through the showcase queue sequentially without cutting off mid-dhikr
  useEffect(() => {
    if (settings.tvAutoSpeak && !isSequentialPlaying && !activeSequentialDhikrId) {
      const startIdx = Math.max(
        0,
        showcasePool.findIndex((d) => d.id === rotating.item.id)
      );
      onStartSequentialAdhkar(showcasePool, startIdx);
    }
  }, [
    settings.tvAutoSpeak,
    isSequentialPlaying,
    activeSequentialDhikrId,
    showcasePool,
    rotating.item.id,
    onStartSequentialAdhkar,
  ]);

  // Remote-control D-pad arrow keyboard navigation across focusable TV tiles
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitTV();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const focusables = Array.from(
          containerRef.current?.querySelectorAll<HTMLElement>('.tv-focusable') || []
        );
        if (focusables.length === 0) return;
        const idx = focusables.indexOf(document.activeElement as HTMLElement);
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx =
          idx === -1 ? 0 : (idx + dir + focusables.length) % focusables.length;
        focusables[nextIdx]?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExitTV]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen restricted in embedded sandbox iframe; fallback keeps full-viewport overlay
    }
  };

  const handleToggleTvVoice = () => {
    if (settings.tvAutoSpeak || isSequentialPlaying) {
      if (settings.tvAutoSpeak) onToggleAutoSpeak();
      onStopSequential();
    } else {
      onToggleAutoSpeak();
      const startIdx = Math.max(
        0,
        showcasePool.findIndex((d) => d.id === rotating.item.id)
      );
      onStartSequentialAdhkar(showcasePool, startIdx);
    }
  };

  const activeBackground = getAppBackground(settings.backgroundId);

  if (isMobile) {
    return (
      <div
        ref={containerRef}
        role="region"
        aria-label={labels.navTv}
        className="mobile-clock-shell fixed inset-0 z-50 bg-[#07231B] text-[#FBF8F1] overflow-y-auto flex flex-col gap-2.5 islamic-lattice-bg"
      >
        {/* Compact Mobile Clock Header synced with Islamic Background Gallery */}
        <header className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[#0D3B2E]/95 shadow-lg shrink-0">
          <img
            src={activeBackground.img}
            alt={settings.language === 'ar' ? activeBackground.labelAr : activeBackground.labelEn}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07231B]/85 via-[#0D3B2E]/75 to-[#07231B]/95" />

          <div
            className={`relative z-10 p-3 flex ${
              isMobileLandscape ? 'flex-row items-center justify-between gap-3' : 'flex-col gap-2'
            }`}
          >
            {/* Top Utility Strip: Brand + Compact Actions */}
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="min-w-0">
                <div className="font-quran text-xl leading-none font-bold text-[#E5C364]">
                  حِصْنُ الوَقْت
                </div>
                <div className="text-[10px] tracking-[0.14em] text-white/80 truncate mt-0.5">
                  {settings.language === 'ar' ? settings.location.nameAr : settings.location.nameEn}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleTvVoice}
                  aria-label="Toggle continuous sequential Adhkar reading"
                  className={`min-w-[38px] min-h-[38px] p-2 rounded-xl border flex items-center justify-center cursor-pointer ${
                    settings.tvAutoSpeak || isSequentialPlaying
                      ? 'bg-[#D4AF37] text-[#0D3B2E] border-[#D4AF37]'
                      : 'bg-[#07231B]/90 text-[#E5C364] border-[#D4AF37]/40'
                  }`}
                >
                  {settings.tvAutoSpeak || isSequentialPlaying ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Toggle Fullscreen"
                  className="min-w-[38px] min-h-[38px] p-2 rounded-xl bg-[#07231B]/90 border border-[#D4AF37]/40 text-[#E5C364] flex items-center justify-center cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={onExitTV}
                  className="min-h-[38px] px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                >
                  {settings.language === 'ar' ? 'خروج' : 'Exit'}
                </button>
              </div>
            </div>

            {/* Big Readable Clock + Dates */}
            <div className={`flex flex-col ${isMobileLandscape ? 'items-end shrink-0' : 'items-center text-center pt-1'}`}>
              <div dir="ltr" className="inline-flex items-baseline gap-1.5">
                <span
                  className={`font-clock leading-none font-bold text-white tracking-tight ${
                    isMobileLandscape ? 'text-3xl' : 'text-[2.45rem]'
                  }`}
                >
                  {clock.time}
                </span>
                {clock.period && (
                  <span className="text-sm font-bold text-[#E5C364]">{clock.period}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] text-[#FBF8F1]/90 mt-1">
                <span>{gregorian}</span>
                <span className="text-[#E5C364]">·</span>
                <span className="font-bold text-[#E5C364]">{hijri.full}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Next Prayer Highlight + Responsive Prayer Grid */}
        <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/45 p-2.5 space-y-2 shrink-0">
          <div className="rounded-xl bg-[#0D3B2E] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border border-[#D4AF37]/50">
            <div className="min-w-0">
              <div className="text-[11px] text-[#E5C364] font-semibold">
                {prayers.activeIqamahPrayer ? labels.iqamahIn : labels.nextPrayer}
              </div>
              <div className="text-base font-bold leading-tight">
                {labels.prayers[prayers.activeIqamahPrayer || prayers.nextPrayer]}
              </div>
            </div>
            <div dir="ltr" className="font-clock text-2xl font-bold text-[#E5C364] leading-none shrink-0">
              {prayers.activeIqamahPrayer
                ? prayers.iqamahRemainingText
                : prayers.countdownText}
            </div>
          </div>

          <div
            className={`grid gap-1.5 ${
              isMobileLandscape ? 'grid-cols-5' : 'grid-cols-2'
            }`}
          >
            {prayers.prayers.map((entry, idx) => {
              const isNext = entry.key === prayers.nextPrayer;
              const spanLast = !isMobileLandscape && idx === 4 ? 'col-span-2' : '';
              return (
                <div
                  key={entry.key}
                  className={`rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 border ${spanLast} ${
                    isNext
                      ? 'bg-[#DCEAD7] dark:bg-[#16513F] border-[#0D3B2E] dark:border-[#E5C364]'
                      : 'bg-white/80 dark:bg-[#08241C] border-[#D4AF37]/25'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {TV_PRAYER_ICONS[entry.key]}
                    <span className="text-xs sm:text-sm font-bold truncate">
                      {labels.prayers[entry.key]}
                    </span>
                  </div>
                  <span dir="ltr" className="font-clock text-xs sm:text-sm font-bold shrink-0">
                    {entry.formatted}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Active / Rotating Dhikr Card */}
        <article className="rounded-2xl bg-gradient-to-b from-[#0F4334] to-[#08241C] border border-[#D4AF37]/50 p-3.5 flex flex-col justify-between items-center text-center gap-2.5 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-[#E5C364]">
            {isSequentialPlaying ? <ListMusic className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{labels.currentDhikr}</span>
            <span className="text-white/60">·</span>
            {activeSequentialItem && sequentialPosition ? (
              <span className="font-clock text-[11px] text-white/90">
                {sequentialPosition.index + 1}/{sequentialPosition.total}
              </span>
            ) : (
              <span className="font-clock text-[11px] text-white/85">
                {rotating.secondsUntilNext}s
              </span>
            )}
          </div>

          <p dir="rtl" className="font-adhkar text-xl leading-[2.0] text-white px-1">
            {displayedCenterDhikr.arabic}
          </p>

          <div className="w-full space-y-2">
            <div className="text-[11px] text-[#E5C364]/90">
              {displayedCenterDhikr.source} · {displayedCenterDhikr.authenticity}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {activeSequentialItem ? (
                <>
                  <button
                    type="button"
                    onClick={() => onStepSequential(-1)}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>{settings.language === 'ar' ? 'السابق' : 'Prev'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (settings.tvAutoSpeak) onToggleAutoSpeak();
                      onStopSequential();
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>{settings.language === 'ar' ? 'إيقاف' : 'Stop'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepSequential(1)}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
                  >
                    <span>{settings.language === 'ar' ? 'التالي' : 'Next'}</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = Math.max(
                      0,
                      showcasePool.findIndex((d) => d.id === rotating.item.id)
                    );
                    onStartSequentialAdhkar(showcasePool, startIdx);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0D3B2E] hover:bg-[#e5c364] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {settings.language === 'ar' ? 'تشغيل الأذكار بالدور' : 'Play Continuously'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Compact Bottom Muezzin + Tasbeeh Row */}
        <div className="rounded-2xl bg-[#0D3B2E] border border-[#D4AF37]/40 px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-[#E5C364] font-semibold">{labels.selectedMuezzin}</div>
            <div className="text-xs font-bold truncate text-white">
              {settings.language === 'ar' ? selectedMuezzin.nameAr : selectedMuezzin.nameEn}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onPlayTasbeehPhrase(currentTasbeeh)}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/10 border border-[#D4AF37]/30 text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? 'تسبيح' : 'Tasbeeh'}</span>
            </button>
            <button
              type="button"
              onClick={onPreviewMuezzin}
              aria-label={labels.previewListen}
              className="min-w-[38px] min-h-[38px] p-2 rounded-xl bg-[#D4AF37] text-[#0D3B2E] flex items-center justify-center cursor-pointer"
            >
              <Play className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={labels.navTv}
      className="fixed inset-0 z-50 bg-[#07231B] text-[#FBF8F1] overflow-y-auto p-[max(clamp(0.75rem,1.8vw,2.25rem),env(safe-area-inset-top))] islamic-lattice-bg"
    >
      <div className="max-w-[2400px] mx-auto w-full min-h-full flex flex-col justify-between gap-[clamp(0.75rem,1.4vw,1.5rem)]">
      {/* Top Banner Row */}
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center rounded-2xl bg-[#0D3B2E]/95 border border-[#D4AF37]/40 p-4 shadow-lg">
        {/* Clock & Dates */}
        <div className="lg:col-span-4 space-y-1">
          <div dir="ltr" className="inline-flex items-baseline gap-2">
            <span className="font-clock text-[clamp(2rem,3.4vw,4rem)] leading-none font-bold text-white tracking-tight">
              {clock.time}
            </span>
            {clock.period && (
              <span className="text-lg font-bold text-[#E5C364]">{clock.period}</span>
            )}
          </div>
          <div className="text-[clamp(0.75rem,0.9vw,1.15rem)] text-[#FBF8F1]/90">{gregorian}</div>
          <div className="text-[clamp(0.75rem,0.95vw,1.2rem)] font-bold text-[#E5C364]">
            {hijri.full} · {settings.language === 'ar' ? settings.location.nameAr : settings.location.nameEn}
          </div>
        </div>

        {/* Panoramic Center synced with Islamic Background Gallery */}
        <div className="lg:col-span-4 relative h-[clamp(5.5rem,7vw,9.5rem)] rounded-xl overflow-hidden border border-[#D4AF37]/30">
          <img
            src={activeBackground.img}
            alt={settings.language === 'ar' ? activeBackground.labelAr : activeBackground.labelEn}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07231B]/70 via-transparent to-transparent" />
        </div>

        {/* Brand + TV Controls */}
        <div className="lg:col-span-4 flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div className="text-start lg:text-end">
            <div className="font-quran text-[clamp(1.75rem,2.4vw,3.1rem)] leading-tight font-bold text-[#E5C364]">حِصْنُ الوَقْت</div>
            <div className="text-[clamp(0.6875rem,0.75vw,1rem)] tracking-widest text-white/80">HISN AL-WAQT</div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTvVoice}
              aria-label="Toggle continuous sequential Adhkar reading"
              className={`tv-focusable px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                settings.tvAutoSpeak || isSequentialPlaying
                  ? 'bg-[#D4AF37] text-[#0D3B2E] border-[#D4AF37]'
                  : 'bg-[#07231B] text-[#E5C364] border-[#D4AF37]/40'
              }`}
            >
              {settings.tvAutoSpeak || isSequentialPlaying ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {settings.language === 'ar'
                  ? settings.tvAutoSpeak || isSequentialPlaying
                    ? 'قراءة الأذكار بالدور (مفعّل)'
                    : 'قراءة الأذكار بالدور'
                  : settings.tvAutoSpeak || isSequentialPlaying
                  ? 'Sequential Audio On'
                  : 'Continuous Audio'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              className="tv-focusable p-2 rounded-xl bg-[#07231B] border border-[#D4AF37]/40 text-[#E5C364] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onExitTV}
              className="tv-focusable px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
            >
              {settings.language === 'ar' ? 'خروج' : 'Exit TV'}
            </button>
          </div>
        </div>
      </header>

      {/* Wide Prayer Times & Countdown Strip */}
      <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/45 p-[clamp(0.75rem,1.1vw,1.5rem)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[clamp(0.625rem,0.9vw,1.25rem)]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1 rounded-xl bg-[#0D3B2E] text-white p-[clamp(0.75rem,1vw,1.4rem)] flex flex-col justify-center items-center text-center border border-[#D4AF37]/50">
          <div className="text-[clamp(0.75rem,0.9vw,1.2rem)] text-[#E5C364] font-semibold">
            {prayers.activeIqamahPrayer ? labels.iqamahIn : labels.nextPrayer}
          </div>
          <div className="text-[clamp(1.05rem,1.35vw,1.9rem)] font-bold">
            {labels.prayers[prayers.activeIqamahPrayer || prayers.nextPrayer]}
          </div>
          <div dir="ltr" className="font-clock text-[clamp(1.35rem,1.9vw,2.6rem)] font-bold text-[#E5C364] mt-0.5 leading-tight">
            {prayers.activeIqamahPrayer
              ? prayers.iqamahRemainingText
              : prayers.countdownText}
          </div>
        </div>

        {prayers.prayers.map((entry) => {
          const isNext = entry.key === prayers.nextPrayer;
          return (
            <div
              key={entry.key}
              className={`rounded-xl p-[clamp(0.75rem,1vw,1.4rem)] flex flex-col items-center justify-center gap-1 border ${
                isNext
                  ? 'bg-[#DCEAD7] dark:bg-[#16513F] border-[#0D3B2E] dark:border-[#E5C364]'
                  : 'bg-white/75 dark:bg-[#08241C] border-[#D4AF37]/25'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {TV_PRAYER_ICONS[entry.key]}
                <span className="text-[clamp(0.95rem,1.2vw,1.65rem)] font-bold">{labels.prayers[entry.key]}</span>
              </div>
              <span dir="ltr" className="font-clock text-[clamp(1.1rem,1.4vw,2rem)] font-bold mt-0.5">{entry.formatted}</span>
            </div>
          );
        })}
      </section>

      {/* Central 3-Column Adhkar Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 items-stretch">
        {/* Side Time-Appropriate Adhkar */}
        <article className="lg:col-span-3 rounded-2xl bg-[#0D3B2E]/90 border border-[#D4AF37]/35 p-[clamp(1rem,1.4vw,2rem)] flex flex-col justify-between gap-3">
          <div className="text-[clamp(0.875rem,1.1vw,1.5rem)] font-bold text-[#E5C364] text-center">
            {sidePeriodTitle}
          </div>
          <p dir="rtl" className="font-adhkar text-[clamp(1.15rem,1.5vw,2.2rem)] leading-[1.95] text-center text-[#FBF8F1]">
            {timeSideSample.arabic}
          </p>
          <div className="text-[clamp(0.7rem,0.85vw,1.1rem)] text-center text-[#E5C364]/80">{timeSideSample.source}</div>
        </article>

        {/* Center Current Dhikr (Synced with Sequential Continuous Reading OR 20s rotation) */}
        <article className="lg:col-span-6 rounded-2xl bg-gradient-to-b from-[#0F4334] to-[#08241C] border-2 border-[#D4AF37]/55 p-[clamp(1.25rem,1.8vw,2.75rem)] flex flex-col justify-between items-center text-center shadow-xl gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2 text-[clamp(0.875rem,1.1vw,1.5rem)] font-bold text-[#E5C364]">
            {isSequentialPlaying ? <ListMusic className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
            <span>{labels.currentDhikr}</span>
            <span className="text-white/60">·</span>
            {activeSequentialItem && sequentialPosition ? (
              <span className="font-clock text-xs text-white/90">
                {settings.language === 'ar'
                  ? `متواصل بالدور ${sequentialPosition.index + 1}/${sequentialPosition.total}`
                  : `Queue ${sequentialPosition.index + 1}/${sequentialPosition.total}`}
              </span>
            ) : (
              <span className="font-clock text-xs text-white/85">
                {rotating.secondsUntilNext}s
              </span>
            )}
          </div>

          <p
            dir="rtl"
            className="font-adhkar text-[clamp(1.4rem,2.6vw,3rem)] leading-[2.0] text-white my-2 max-w-[46ch]"
          >
            {displayedCenterDhikr.arabic}
          </p>

          <div className="w-full space-y-2.5">
            <div className="text-[clamp(0.75rem,0.9vw,1.2rem)] text-[#E5C364]/90 space-y-1">
              <div>{displayedCenterDhikr.source} · {displayedCenterDhikr.authenticity}</div>
              <div className="text-white/70">
                {activeSequentialItem
                  ? settings.language === 'ar'
                    ? 'ينتقل تلقائياً للذكر التالي فور انتهاء التلاوة'
                    : 'Automatically advances when recitation finishes'
                  : labels.rotatingEvery20s}
              </div>
            </div>

            {/* Inline TV Queue Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {activeSequentialItem ? (
                <>
                  <button
                    type="button"
                    onClick={() => onStepSequential(-1)}
                    className="tv-focusable px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>{settings.language === 'ar' ? 'السابق' : 'Prev'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (settings.tvAutoSpeak) onToggleAutoSpeak();
                      onStopSequential();
                    }}
                    className="tv-focusable px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>{settings.language === 'ar' ? 'إيقاف القراءة' : 'Stop'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepSequential(1)}
                    className="tv-focusable px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
                  >
                    <span>{settings.language === 'ar' ? 'التالي' : 'Next'}</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = Math.max(
                      0,
                      showcasePool.findIndex((d) => d.id === rotating.item.id)
                    );
                    onStartSequentialAdhkar(showcasePool, startIdx);
                  }}
                  className="tv-focusable px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0D3B2E] hover:bg-[#e5c364] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {settings.language === 'ar'
                      ? 'تشغيل الأذكار على طول بالدور'
                      : 'Play Adhkar Continuously'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Side Quranic Supplications */}
        <article className="lg:col-span-3 rounded-2xl bg-[#0D3B2E]/90 border border-[#D4AF37]/35 p-[clamp(1rem,1.4vw,2rem)] flex flex-col justify-between gap-3">
          <div className="text-[clamp(0.875rem,1.1vw,1.5rem)] font-bold text-[#E5C364] text-center">
            {labels.quranicSupplications}
          </div>
          <p dir="rtl" className="font-quran text-[clamp(1.15rem,1.5vw,2.2rem)] leading-[1.95] text-center text-[#FBF8F1]">
            ﴿ {sideDua.arabic} ﴾
          </p>
          <div className="text-[clamp(0.7rem,0.85vw,1.1rem)] text-center text-[#E5C364]/80">{sideDua.source}</div>
        </article>
      </section>

      {/* Bottom Row: 25 Tasbeeh & Tahleel Showcase + Selected Muezzin */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-9 rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border border-[#D4AF37]/45 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setTasbeehIndex((i) => (i - 1 + TASBEEH_PHRASES.length) % TASBEEH_PHRASES.length)
              }
              aria-label="Previous Tasbeeh"
              className="tv-focusable p-2.5 rounded-xl bg-[#0D3B2E]/10 dark:bg-[#08241C] border border-[#D4AF37]/30 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#D4AF37]/20 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setTasbeehIndex((i) => (i + 1) % TASBEEH_PHRASES.length)}
              aria-label="Next Tasbeeh"
              className="tv-focusable p-2.5 rounded-xl bg-[#0D3B2E]/10 dark:bg-[#08241C] border border-[#D4AF37]/30 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#D4AF37]/20 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 text-center space-y-1.5">
            <div className="text-[clamp(0.75rem,0.9vw,1.2rem)] font-bold text-[#B8862D] dark:text-[#E5C364]">
              {settings.language === 'ar'
                ? `التسبيح والتهليل والتكبير (${((tasbeehIndex + Math.floor(now.getTime() / 15000)) % TASBEEH_PHRASES.length) + 1}/${TASBEEH_PHRASES.length})`
                : `Tasbeeh, Tahmeed & Tahleel (${((tasbeehIndex + Math.floor(now.getTime() / 15000)) % TASBEEH_PHRASES.length) + 1}/${TASBEEH_PHRASES.length})`}
              {' · '}
              {currentTasbeeh.source}
            </div>
            <p dir="rtl" className="font-adhkar text-[clamp(1.35rem,2.2vw,2.75rem)] leading-relaxed text-[#0D3B2E] dark:text-[#FBF8F1]">
              {currentTasbeeh.arabic}
            </p>
            {settings.language !== 'ar' && (
              <p className="text-[clamp(0.75rem,0.9vw,1.15rem)] text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80">
                {currentTasbeeh.translationEn}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onPlayTasbeehPhrase(currentTasbeeh)}
            className="tv-focusable px-[clamp(1rem,1.2vw,1.75rem)] py-[clamp(0.625rem,0.8vw,1rem)] rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-[clamp(0.75rem,0.9vw,1.15rem)] font-bold flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Volume2 className="w-[clamp(1rem,1.15vw,1.4rem)] h-[clamp(1rem,1.15vw,1.4rem)]" />
            <span>{labels.listen}</span>
          </button>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-[#0D3B2E] border border-[#D4AF37]/45 p-[clamp(1rem,1.2vw,1.75rem)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[clamp(0.75rem,0.85vw,1.15rem)] text-[#E5C364] font-semibold">{labels.selectedMuezzin}</div>
            <div className="text-[clamp(0.9rem,1.1vw,1.45rem)] font-bold truncate mt-0.5 text-white">
              {settings.language === 'ar' ? selectedMuezzin.nameAr : selectedMuezzin.nameEn}
            </div>
          </div>
          <button
            type="button"
            onClick={onPreviewMuezzin}
            aria-label={labels.previewListen}
            className="tv-focusable p-3 rounded-xl bg-[#D4AF37] text-[#0D3B2E] shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Bottom TV Remote Navigation Dock */}
      {!settings.tvLowInteractionMode && (
        <nav
          aria-label="TV Remote Dock"
          className="rounded-2xl bg-[#0D3B2E]/95 border border-[#D4AF37]/35 px-3 py-2 flex flex-wrap items-center justify-center gap-2"
        >
          {[
            {id: 'dashboard' as AppTab, label: labels.navDashboard, icon: <Home className="w-4 h-4" />},
            {id: 'quran' as AppTab, label: labels.navQuran, icon: <BookOpen className="w-4 h-4" />},
            {id: 'adhkar' as AppTab, label: labels.navAdhkar, icon: <HeartHandshake className="w-4 h-4" />},
            {id: 'tasbeeh_audio' as AppTab, label: labels.navTasbeehAudio, icon: <Volume2 className="w-4 h-4" />},
            {id: 'calendar' as AppTab, label: labels.navCalendar, icon: <Calendar className="w-4 h-4" />},
            {id: 'settings' as AppTab, label: labels.navSettings, icon: <Settings className="w-4 h-4" />},
          ].map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => {
                onExitTV();
                onNavigate(nav.id);
              }}
              className="tv-focusable flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-[#D4AF37] hover:text-[#0D3B2E] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {nav.icon}
              <span>{nav.label}</span>
            </button>
          ))}
        </nav>
      )}
      </div>
    </div>
  );
};
