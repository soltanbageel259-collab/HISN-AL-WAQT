import React from 'react';
import {
  FastForward,
  Pause,
  Play,
  Repeat,
  Rewind,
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

  return (
    <div
      role="region"
      aria-label="Audio Player Controls"
      className="fixed inset-x-0 z-30 bg-[#0D3B2E] text-[#FBF8F1] border-t border-[#D4AF37]/35 shadow-2xl py-2 adaptive-audio-bar"
    >
      <div className="w-full flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 px-1 sm:px-3">
        {/* Track title & offline / sync indicator */}
        <div className="min-w-[140px] flex-1 basis-[160px] max-w-md">
          <div className="flex items-center gap-2">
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
          <p className="text-xs text-[#FBF8F1]/70 truncate">
            {audio.subtitle}
            {audio.quranContext?.syncModeLabel ? ` · ${audio.quranContext.syncModeLabel}` : ''}
          </p>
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
