import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Headphones,
  ListMusic,
  Play,
  ShieldCheck,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {TASBEEH_PHRASES} from '../data/audioCatalog';
import type {AppSettings, TasbeehPhraseItem, UserAudioTrack} from '../types';
import type {UILabels} from '../utils/i18n';

interface TasbeehAudioViewProps {
  settings: AppSettings;
  labels: UILabels;
  userTracks: UserAudioTrack[];
  activeSequentialTasbeehId?: string;
  isSequentialPlaying?: boolean;
  sequentialPosition?: {index: number; total: number} | null;
  onPlayTasbeehPhrase: (phrase: TasbeehPhraseItem) => void;
  onStartSequentialTasbeeh: (phrases: TasbeehPhraseItem[], startIndex?: number) => void;
  onStepSequential: (delta: 1 | -1) => void;
  onStopSequential: () => void;
  onUploadUserAudio: (file: File, category: UserAudioTrack['category']) => void;
  onPlayUserTrack: (track: UserAudioTrack) => void;
}

export const TasbeehAudioView: React.FC<TasbeehAudioViewProps> = ({
  settings,
  labels,
  userTracks,
  activeSequentialTasbeehId,
  isSequentialPlaying,
  sequentialPosition,
  onPlayTasbeehPhrase,
  onStartSequentialTasbeeh,
  onStepSequential,
  onStopSequential,
  onUploadUserAudio,
  onPlayUserTrack,
}) => {
  const tasbeehTracks = userTracks.filter((t) => t.category === 'tasbeeh');

  return (
    <div className="adaptive-page">
      {/* Header Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/40 p-5 sm:p-6 text-[#FBF8F1]">
        <img
          src="/src/assets/images/islamic_archway_dusk_1797345410874.jpg"
          alt="Mosque Courtyard"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07231B]/95 via-[#0D3B2E]/85 to-[#07231B]/90" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-[#E5C364] flex items-center gap-2.5">
              <Volume2 className="w-6 h-6" />
              <span>
                {labels.navTasbeehAudio} ({TASBEEH_PHRASES.length})
              </span>
            </h2>
            <p className="text-sm text-[#FBF8F1]/85 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#E5C364] shrink-0" />
              <span>
                {settings.language === 'ar'
                  ? `موسوعة التسبيح والتحميد والتهليل والتكبير والاستغفار (${TASBEEH_PHRASES.length} صيغة مأثورة تعمل بدون إنترنت)`
                  : `Verified Tasbeeh, Tahmeed, Tahleel & Takbeer collection (${TASBEEH_PHRASES.length} offline recordings)`}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                isSequentialPlaying
                  ? onStopSequential()
                  : onStartSequentialTasbeeh(TASBEEH_PHRASES, 0)
              }
              className={`px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap ${
                isSequentialPlaying
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-[#134E3D] text-[#E5C364] border border-[#D4AF37]/50 hover:bg-[#19634D]'
              }`}
            >
              {isSequentialPlaying ? (
                <Square className="w-4 h-4" />
              ) : (
                <ListMusic className="w-4 h-4" />
              )}
              <span>
                {isSequentialPlaying
                  ? settings.language === 'ar'
                    ? 'إيقاف التشغيل المتواصل'
                    : 'Stop Sequential'
                  : settings.language === 'ar'
                  ? 'تشغيل التسبيح والتهليل بالدور'
                  : 'Play All in Order'}
              </span>
            </button>

            <label className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0D3B2E] font-bold text-xs cursor-pointer hover:bg-[#e5c364] transition-colors flex items-center gap-2 whitespace-nowrap">
              <Upload className="w-4 h-4" />
              <span>
                {settings.language === 'ar' ? '+ إضافة صوت تسبيح من جهازي' : '+ Upload Audio File'}
              </span>
              <input
                type="file"
                accept="audio/mp3,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadUserAudio(f, 'tasbeeh');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </section>

      {/* Active Sequential Playback Banner */}
      {activeSequentialTasbeehId && sequentialPosition && (
        <div className="rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/50 p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-3 py-1 rounded-xl bg-[#D4AF37] text-[#0D3B2E] text-xs font-bold font-clock shrink-0">
              {sequentialPosition.index + 1} / {sequentialPosition.total}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#E5C364] truncate">
              {settings.language === 'ar'
                ? 'تشغيل التسبيح والتهليل متواصلاً بالدور...'
                : 'Playing Tasbeeh & Tahleel sequentially...'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStepSequential(-1)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? 'السابق' : 'Prev'}</span>
            </button>
            <button
              type="button"
              onClick={() => onStepSequential(1)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center gap-1 cursor-pointer"
            >
              <span>{settings.language === 'ar' ? 'التالي' : 'Next'}</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onStopSequential}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3" />
              <span>{settings.language === 'ar' ? 'إيقاف' : 'Stop'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Authentic Tasbeeh Audio Tracks (25 items) */}
      <section className="adaptive-grid-cards">
        {TASBEEH_PHRASES.map((phrase, idx) => {
          const isActive = activeSequentialTasbeehId === phrase.id;
          return (
            <article
              key={phrase.id}
              className={`rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                isActive
                  ? 'bg-[#F2E9D2] dark:bg-[#144B3B] border-2 border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                  : 'bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8A6518] dark:text-[#E5C364]">
                  <span className="font-clock font-bold">#{idx + 1}</span>
                  <span>{phrase.source}</span>
                </div>
                <p
                  dir="rtl"
                  className="font-adhkar text-2xl text-[#0D3B2E] dark:text-[#FBF8F1] leading-loose"
                >
                  {phrase.arabic}
                </p>
                {settings.language !== 'ar' && (
                  <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/85">
                    {phrase.translationEn}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/15 pt-3">
                <button
                  type="button"
                  onClick={() => onStartSequentialTasbeeh(TASBEEH_PHRASES, idx)}
                  className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span>{settings.language === 'ar' ? 'بالدور من هنا' : 'Queue Here'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayTasbeehPhrase(phrase)}
                  className="px-5 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{settings.language === 'ar' ? 'تكرار هذا الذكر' : labels.play}</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* User Uploaded Tasbeeh Audio Files */}
      {tasbeehTracks.length > 0 && (
        <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 space-y-3">
          <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
            <Headphones className="w-4 h-4" />
            <span>
              {settings.language === 'ar'
                ? 'ملفات التسبيح المحفوظة من جهازك (بدون نت)'
                : 'Device Tasbeeh Audio Library (Offline)'}
            </span>
          </h3>
          <div className="adaptive-grid-compact">
            {tasbeehTracks.map((track) => (
              <div
                key={track.id}
                className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 px-4 py-3 flex items-center justify-between gap-2"
              >
                <span className="text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] truncate">
                  {track.title}
                </span>
                <button
                  type="button"
                  onClick={() => onPlayUserTrack(track)}
                  className="px-3 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{labels.play}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
