import React from 'react';
import {
  ChevronDown,
  FastForward,
  Loader2,
  Pause,
  Play,
  Repeat,
  Rewind,
  RotateCw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type {AudioPlaybackState} from '../types';
import {formatDurationHMS} from '../utils/prayerEngine';

interface GlobalAudioBarProps {
  audio: AudioPlaybackState | null;
  isMobile?: boolean;
  isArabic?: boolean;
  isInQuranView?: boolean;
  mobileVisible?: boolean;
  onMobileReveal?: () => void;
  onMobileHide?: () => void;
  onMobileInteract?: () => void;
  onMobileHoldChange?: (holding: boolean) => void;
  onRetry?: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (seconds: number) => void;
  onSkip: (deltaSeconds: number) => void;
  onStepVerse?: (delta: 1 | -1) => void;
  onStepSurah?: (delta: 1 | -1) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onRateChange: (rate: 0.75 | 1 | 1.25 | 1.5) => void;
  onToggleLoop: () => void;
}

export const GlobalAudioBar: React.FC<GlobalAudioBarProps> = ({
  audio,
  isMobile = false,
  isArabic = true,
  isInQuranView = false,
  mobileVisible = true,
  onMobileReveal,
  onMobileHide,
  onMobileInteract,
  onMobileHoldChange,
  onRetry,
  onTogglePlay,
  onStop,
  onSeek,
  onSkip,
  onStepVerse,
  onStepSurah,
  onVolumeChange,
  onToggleMute,
  onRateChange,
  onToggleLoop,
}) => {
  if (!audio) return null;

  const rates: (0.75 | 1 | 1.25 | 1.5)[] = [0.75, 1, 1.25, 1.5];
  const isQuran = audio.category === 'quran' && Boolean(audio.quranContext);

  // Mobile-only compact auto-hide audio player (< 600px)
  if (isMobile) {
    const progressMax = audio.duration > 0 ? audio.duration : 100;
    const progressVal = Math.min(progressMax, Math.max(0, audio.currentTime || 0));

    return (
      <>
        {/* Floating minimal restore pill when player is auto-hidden */}
        {!mobileVisible && (
          <button
            type="button"
            data-testid="mobile-audio-restore-pill"
            onClick={() => onMobileReveal?.()}
            aria-label={isArabic ? 'إظهار مشغل الصوت' : 'Show Audio Player'}
            className={`fixed z-30 mobile-audio-pill-restore ${
              isInQuranView ? 'in-quran-view' : ''
            } h-11 px-3 rounded-full bg-[#0D3B2E]/95 border border-[#D4AF37]/70 text-[#E5C364] shadow-lg flex items-center gap-1.5 text-xs font-bold cursor-pointer backdrop-blur-md`}
          >
            {audio.isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : audio.isPlaying ? (
              <Volume2 className="w-4 h-4 shrink-0" />
            ) : (
              <Play className="w-4 h-4 shrink-0" />
            )}
            <span className="max-w-[110px] truncate">{audio.title}</span>
          </button>
        )}

        {/* Slim floating dock */}
        <div
          role="region"
          data-testid="mobile-audio-player"
          data-visible={mobileVisible ? 'true' : 'false'}
          aria-label={isArabic ? 'عناصر التحكم بالصوت' : 'Audio Player Controls'}
          aria-hidden={!mobileVisible}
          onPointerDown={() => onMobileInteract?.()}
          onFocusCapture={() => onMobileHoldChange?.(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              onMobileHoldChange?.(false);
            }
          }}
          className={`fixed inset-x-0 z-30 mobile-audio-sheet ${
            isInQuranView ? 'in-quran-view' : ''
          } ${mobileVisible ? '' : 'is-hidden'}`}
        >
          <div className="rounded-2xl bg-[#0D3B2E]/97 backdrop-blur-md text-[#FBF8F1] border border-[#D4AF37]/45 shadow-2xl overflow-hidden">
            {/* Slim interactive seek scrubber */}
            {audio.duration > 0 && (
              <div className="flex items-center gap-2 px-3 pt-1.5">
                <span className="font-clock text-[10px] text-[#E5C364]/90 shrink-0 tabular-nums">
                  {formatDurationHMS(audio.currentTime).slice(3)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={progressMax}
                  step={0.5}
                  value={progressVal}
                  onPointerDown={() => onMobileHoldChange?.(true)}
                  onPointerUp={() => onMobileHoldChange?.(false)}
                  onPointerCancel={() => onMobileHoldChange?.(false)}
                  onTouchStart={() => onMobileHoldChange?.(true)}
                  onTouchEnd={() => onMobileHoldChange?.(false)}
                  onChange={(e) => {
                    onMobileInteract?.();
                    onSeek(Number(e.target.value));
                  }}
                  aria-label="Audio seek bar"
                  className="flex-1 h-4 accent-[#D4AF37] cursor-pointer"
                />
                <span className="font-clock text-[10px] text-white/75 shrink-0 tabular-nums">
                  {formatDurationHMS(audio.duration).slice(3)}
                </span>
              </div>
            )}

            {/* Compact single-row info + controls */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[52px]">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {audio.isLoading && (
                    <Loader2 className="w-3.5 h-3.5 text-[#E5C364] animate-spin shrink-0" />
                  )}
                  <span className="font-semibold text-xs text-[#E5C364] truncate">
                    {audio.title}
                  </span>
                  {audio.quranContext?.activeAyahNumber && (
                    <span className="font-clock text-[10px] font-bold text-[#FBF8F1]/90 shrink-0">
                      {audio.quranContext.surahNumber}:{audio.quranContext.activeAyahNumber}
                    </span>
                  )}
                </div>
                {audio.error ? (
                  <div className="flex items-center gap-1.5 text-[10px] text-rose-200 truncate">
                    <span className="truncate">{audio.error}</span>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={() => {
                          onMobileInteract?.();
                          onRetry();
                        }}
                        className="inline-flex items-center gap-0.5 text-[#E5C364] font-bold underline shrink-0 cursor-pointer"
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                        <span>{isArabic ? 'إعادة' : 'Retry'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-[#FBF8F1]/75 truncate">
                    {audio.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onMobileInteract?.();
                    if (isQuran && onStepVerse) onStepVerse(-1);
                    else onSkip(-10);
                  }}
                  aria-label={isQuran ? 'Previous Verse' : 'Rewind 10 seconds'}
                  className="w-9 h-9 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Rewind className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onMobileInteract?.();
                    onTogglePlay();
                  }}
                  aria-label={audio.isPlaying ? 'Pause audio' : 'Play audio'}
                  className="w-10 h-10 rounded-full bg-[#D4AF37] text-[#0D3B2E] flex items-center justify-center hover:bg-[#e5c364] transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  {audio.isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : audio.isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onMobileInteract?.();
                    if (isQuran && onStepVerse) onStepVerse(1);
                    else onSkip(10);
                  }}
                  aria-label={isQuran ? 'Next Verse' : 'Forward 10 seconds'}
                  className="w-9 h-9 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <FastForward className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onMobileInteract?.();
                    onToggleLoop();
                  }}
                  aria-label="Toggle Loop"
                  aria-pressed={audio.loop}
                  className={`w-9 h-9 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                    audio.loop ? 'bg-[#D4AF37]/25 text-[#E5C364]' : 'hover:bg-white/10 text-white/75'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onStop()}
                  aria-label="Stop audio"
                  className="w-9 h-9 rounded-lg hover:bg-white/10 text-white/80 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onMobileHide?.()}
                  aria-label={isArabic ? 'إخفاء المشغل' : 'Hide Player'}
                  className="w-8 h-9 rounded-lg hover:bg-white/10 text-[#E5C364] transition-colors cursor-pointer flex items-center justify-center"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      role="region"
      aria-label="Audio Player Controls"
      className="fixed inset-x-0 z-30 bg-[#0D3B2E] text-[#FBF8F1] border-t border-[#D4AF37]/35 shadow-2xl py-2 adaptive-audio-bar"
    >
      <div className="max-w-[1920px] mx-auto w-full flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-4 px-1 sm:px-3">
        {/* Track title & offline / sync / loading / error indicator */}
        <div className="min-w-[140px] flex-1 basis-[160px] max-w-md">
          <div className="flex items-center gap-2">
            {audio.isLoading && (
              <Loader2 className="w-3.5 h-3.5 text-[#E5C364] animate-spin shrink-0" />
            )}
            <span className="font-semibold text-sm text-[#E5C364] truncate">
              {audio.title}
            </span>
            {audio.quranContext?.activeAyahNumber && (
              <span className="font-clock text-[11px] font-bold text-[#FBF8F1]/90 shrink-0">
                · {audio.quranContext.surahNumber}:{audio.quranContext.activeAyahNumber}
              </span>
            )}
            {audio.isOfflineCached && (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-200 shrink-0">
                <WifiOff className="w-3 h-3" />
                Offline
              </span>
            )}
          </div>
          {audio.error ? (
            <div className="flex items-center gap-2 text-xs text-rose-300">
              <span className="truncate">{audio.error}</span>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>{isArabic ? 'إعادة' : 'Retry'}</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#FBF8F1]/70 truncate">
              {audio.subtitle}
              {audio.quranContext?.syncModeLabel ? ` · ${audio.quranContext.syncModeLabel}` : ''}
            </p>
          )}
        </div>

        {/* Transport controls */}
        <div className="flex items-center gap-1">
          {isQuran && onStepSurah && (
            <button
              type="button"
              onClick={() => onStepSurah(-1)}
              aria-label="Previous Surah"
              title="السورة السابقة"
              className="hidden sm:flex p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] items-center justify-center"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => (isQuran && onStepVerse ? onStepVerse(-1) : onSkip(-10))}
            aria-label={isQuran ? 'Previous Verse' : 'Rewind 10 seconds'}
            title={isQuran ? 'الآية السابقة' : 'ترجيع ١٠ ثوانٍ'}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <Rewind className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={audio.isPlaying ? 'Pause audio' : 'Play audio'}
            className="w-10 h-10 rounded-full bg-[#D4AF37] text-[#0D3B2E] flex items-center justify-center hover:bg-[#e5c364] transition-colors cursor-pointer shrink-0"
          >
            {audio.isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => (isQuran && onStepVerse ? onStepVerse(1) : onSkip(10))}
            aria-label={isQuran ? 'Next Verse' : 'Forward 10 seconds'}
            title={isQuran ? 'الآية التالية' : 'تقديم ١٠ ثوانٍ'}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <FastForward className="w-4 h-4" />
          </button>

          {isQuran && onStepSurah && (
            <button
              type="button"
              onClick={() => onStepSurah(1)}
              aria-label="Next Surah"
              title="السورة التالية"
              className="hidden sm:flex p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] items-center justify-center"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLoop}
            aria-label="Toggle Loop"
            aria-pressed={audio.loop}
            className={`p-2 rounded-lg transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center ${
              audio.loop ? 'bg-[#D4AF37]/25 text-[#E5C364]' : 'hover:bg-white/10 text-white/75'
            }`}
          >
            <Repeat className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label="Stop audio"
            className="p-2 rounded-lg hover:bg-white/10 text-white/75 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>

        {/* Progress scrubber */}
        {audio.duration > 0 && (
          <div className="hidden md:flex items-center gap-2 flex-1 max-w-xs">
            <span className="font-clock text-[11px] text-white/75">
              {formatDurationHMS(audio.currentTime).slice(3)}
            </span>
            <input
              type="range"
              min={0}
              max={audio.duration || 100}
              value={audio.currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Audio seek bar"
              className="flex-1 accent-[#D4AF37] cursor-pointer"
            />
            <span className="font-clock text-[11px] text-white/75">
              {formatDurationHMS(audio.duration).slice(3)}
            </span>
          </div>
        )}

        {/* Speed & Volume */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center bg-white/10 rounded-lg p-0.5">
            {rates.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRateChange(r)}
                className={`px-2 py-1 text-[11px] font-clock rounded-md cursor-pointer transition-colors ${
                  audio.playbackRate === r
                    ? 'bg-[#D4AF37] text-[#0D3B2E] font-bold'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={audio.muted ? 'Unmute' : 'Mute'}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            {audio.muted || audio.volume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#E5C364]" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.muted ? 0 : audio.volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Audio volume"
            className="w-20 accent-[#D4AF37] cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
