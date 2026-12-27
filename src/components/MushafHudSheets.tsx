import React from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  Compass,
  Download,
  FastForward,
  Globe,
  Headphones,
  Languages,
  Layers,
  List,
  Loader2,
  MapPin,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  Rewind,
  ScrollText,
  Search,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {KHATAM_QURAN_DUA, QURANIC_DUAS} from '../data/quranDuas';
import type {
  AppSettings,
  AyahReciterItem,
  QuranCatalogData,
  QuranEditionItem,
  QuranFontItem,
  QuranInfoData,
  QuranRepeatMode,
  QuranScriptItem,
  QuranSurah,
  ReciterItem,
  ReciterMoshaf,
  SurahBitaqah,
  SurahSyncTimeline,
} from '../types';
import type {UILabels} from '../utils/i18n';
import {buildSurahAudioKey} from '../utils/offlineDb';
import {formatDurationHMS} from '../utils/prayerEngine';
import {
  ensureSurahNamesFontLoaded,
  getFirstPageOfSurah,
  getPageMetaSummary,
  getSegmentsForMushafPage,
  isSurahNamesFontLoaded,
} from '../utils/qpcMushaf';
import {getPreferredMoshaf, getQcomMapping, type JuzScheduleEntry} from '../utils/quranSync';
import {stripLeadingBasmalah} from '../utils/mushafTracking';

export type HudSheetId =
  | 'none'
  | 'surahs'
  | 'juz'
  | 'pages'
  | 'tafseer'
  | 'reciters'
  | 'search'
  | 'appearance'
  | 'more';

export type MoreSheetTab = 'bitaqah' | 'tafseer_muyassar' | 'quran_duas' | 'khatam_dua';

export function toArabicIndic(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('');
}

interface MushafHudSheetsProps {
  activeSheet: HudSheetId;
  onCloseSheet: () => void;
  onCloseAllHud: () => void;
  settings: AppSettings;
  labels: UILabels;
  surahs: QuranSurah[];
  activeSurah: QuranSurah | null;
  activePage: number;
  visiblePages: number[];
  selectedAyah?: number;
  onJumpToSurah: (surah: QuranSurah, ayahNum?: number) => void;
  onJumpToPage: (pageNum: number) => void;

  // Surahs / Pages / Juz / Search
  surahQuery: string;
  onChangeSurahQuery: (v: string) => void;
  filteredSurahs: QuranSurah[];
  juzSchedule: JuzScheduleEntry[];
  pageJumpInput: string;
  onChangePageJumpInput: (v: string) => void;
  ayahSearchQuery: string;
  onChangeAyahSearchQuery: (v: string) => void;
  globalAyahMatches: {
    surah: number;
    surahName: string;
    ayah: number;
    page: number;
    text: string;
  }[];

  // Font & Riwayah
  fontStyle: 'qpc_v2' | 'uthmani';
  onSelectBuiltinFontStyle: (style: 'qpc_v2' | 'uthmani') => void;
  quranCatalog: QuranCatalogData | null;
  activeScript: QuranScriptItem | null;
  activeFontItem: QuranFontItem | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;

  // Tafseer & Translations
  activeEdition: QuranEditionItem | null;
  activeTranslitEdition: QuranEditionItem | null;
  editionFilter: 'all' | 'tafseer' | 'translit' | 'bn' | 'en' | 'ur' | 'id' | 'ps';
  onChangeEditionFilter: (
    f: 'all' | 'tafseer' | 'translit' | 'bn' | 'en' | 'ur' | 'id' | 'ps'
  ) => void;
  editionQuery: string;
  onChangeEditionQuery: (v: string) => void;
  filteredEditions: QuranEditionItem[];
  editionVersesByKey: Record<string, Record<number, string>>;
  translationsEn: Record<string, string>;
  loadingEdition: boolean;
  editionError: string | null;
  viewMode: 'book' | 'translation';
  onChangeViewMode: (m: 'book' | 'translation') => void;

  // Reciters & Synced Audio Player
  readingMode: 'audio' | 'silent';
  onSwitchReadingMode: (m: 'audio' | 'silent') => void;
  reciters: ReciterItem[];
  filteredReciters: ReciterItem[];
  totalMoshafsCount: number;
  selectedReciter: ReciterItem | null;
  selectedMoshaf: ReciterMoshaf | null;
  loadedAudioSurah: QuranSurah | null;
  isAnyPlayingSelectedReciter: boolean;
  isAudioPlaying?: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  loadingTimeline: boolean;
  activeTimeline: SurahSyncTimeline | null;
  syncModeBadgeLabel: string;
  liveTrackedAyah?: number;
  repeatMode: QuranRepeatMode;
  onChangeRepeatMode: (m: QuranRepeatMode) => void;
  repeatRangeStart: number;
  onChangeRepeatRangeStart: (n: number) => void;
  repeatRangeEnd: number;
  onChangeRepeatRangeEnd: (n: number) => void;
  onSelectReciterPreservingVerse: (rec: ReciterItem, moshaf?: ReciterMoshaf) => void;
  onPlaySurahAtAyah: (surah: QuranSurah, ayah: number) => void;
  onPlaySurah: (surah: QuranSurah, startAtSec?: number) => void;
  onToggleGlobalAudio?: () => void;
  onStopAudio?: () => void;
  onSeekAudio?: (sec: number) => void;
  onStepVerse: (delta: 1 | -1) => void;
  onStepSurah: (delta: 1 | -1) => void;
  reciterDrawerTab: 'surah' | 'ayah';
  onChangeReciterDrawerTab: (t: 'surah' | 'ayah') => void;
  reciterSyncFilter: 'all' | 'word_sync';
  onChangeReciterSyncFilter: (f: 'all' | 'word_sync') => void;
  reciterQuery: string;
  onChangeReciterQuery: (v: string) => void;
  ayahReciterQuery: string;
  onChangeAyahReciterQuery: (v: string) => void;
  filteredAyahReciters: AyahReciterItem[];
  activeAyahReciter: AyahReciterItem | null;
  showAddReciter: boolean;
  onToggleShowAddReciter: () => void;
  customReciterNameAr: string;
  onChangeCustomReciterNameAr: (v: string) => void;
  customReciterNameEn: string;
  onChangeCustomReciterNameEn: (v: string) => void;
  customMoshafName: string;
  onChangeCustomMoshafName: (v: string) => void;
  customServerUrl: string;
  onChangeCustomServerUrl: (v: string) => void;
  customReciterError: string | null;
  onAddCustomReciter: (e: React.FormEvent) => void;
  onDeleteCustomReciter: (id: number) => void;
  syncingReciters: boolean;
  onSyncOnlineReciters: () => void;
  reciterSyncNotice: string | null;
  cachedKeys: Set<string>;
  downloadingKey: string | null;
  batchProgress: {done: number; total: number} | null;
  downloadError: string | null;
  onDownloadSurah: (surah: QuranSurah) => void;
  onBatchDownloadShortSurahs: () => void;

  // More sheet (Bitaqah, Tafseer Muyassar, Duas, Khatam Dua)
  moreTab: MoreSheetTab;
  onChangeMoreTab: (t: MoreSheetTab) => void;
  activeBitaqah: SurahBitaqah | null;
  onPlayCardAudio?: (url: string, title: string, fallbackText: string) => void;
  arabicTafseerId: string;
  onChangeArabicTafseerId: (id: string) => void;
  quranInfo: QuranInfoData | null;
}

export const MushafHudSheets: React.FC<MushafHudSheetsProps> = ({
  activeSheet,
  onCloseSheet,
  onCloseAllHud,
  settings,
  labels,
  surahs,
  activeSurah,
  activePage,
  visiblePages,
  selectedAyah,
  onJumpToSurah,
  onJumpToPage,
  surahQuery,
  onChangeSurahQuery,
  filteredSurahs,
  juzSchedule,
  pageJumpInput,
  onChangePageJumpInput,
  ayahSearchQuery,
  onChangeAyahSearchQuery,
  globalAyahMatches,
  fontStyle,
  onSelectBuiltinFontStyle,
  quranCatalog,
  activeScript,
  activeFontItem,
  onUpdateSettings,
  activeEdition,
  activeTranslitEdition,
  editionFilter,
  onChangeEditionFilter,
  editionQuery,
  onChangeEditionQuery,
  filteredEditions,
  editionVersesByKey,
  translationsEn,
  loadingEdition,
  editionError,
  viewMode,
  onChangeViewMode,
  readingMode,
  onSwitchReadingMode,
  reciters,
  filteredReciters,
  totalMoshafsCount,
  selectedReciter,
  selectedMoshaf,
  loadedAudioSurah,
  isAnyPlayingSelectedReciter,
  isAudioPlaying,
  audioCurrentTime,
  audioDuration,
  loadingTimeline,
  syncModeBadgeLabel,
  liveTrackedAyah,
  repeatMode,
  onChangeRepeatMode,
  repeatRangeStart,
  onChangeRepeatRangeStart,
  repeatRangeEnd,
  onChangeRepeatRangeEnd,
  onSelectReciterPreservingVerse,
  onPlaySurahAtAyah,
  onPlaySurah,
  onToggleGlobalAudio,
  onStopAudio,
  onSeekAudio,
  onStepVerse,
  onStepSurah,
  reciterDrawerTab,
  onChangeReciterDrawerTab,
  reciterSyncFilter,
  onChangeReciterSyncFilter,
  reciterQuery,
  onChangeReciterQuery,
  ayahReciterQuery,
  onChangeAyahReciterQuery,
  filteredAyahReciters,
  activeAyahReciter,
  showAddReciter,
  onToggleShowAddReciter,
  customReciterNameAr,
  onChangeCustomReciterNameAr,
  customReciterNameEn,
  onChangeCustomReciterNameEn,
  customMoshafName,
  onChangeCustomMoshafName,
  customServerUrl,
  onChangeCustomServerUrl,
  customReciterError,
  onAddCustomReciter,
  onDeleteCustomReciter,
  syncingReciters,
  onSyncOnlineReciters,
  reciterSyncNotice,
  cachedKeys,
  downloadingKey,
  batchProgress,
  downloadError,
  onDownloadSurah,
  onBatchDownloadShortSurahs,
  moreTab,
  onChangeMoreTab,
  activeBitaqah,
  onPlayCardAudio,
  arabicTafseerId,
  onChangeArabicTafseerId,
}) => {
  const [surahNamesReady, setSurahNamesReady] = React.useState<boolean>(() =>
    isSurahNamesFontLoaded()
  );

  React.useEffect(() => {
    if (surahNamesReady) return;
    let active = true;
    void ensureSurahNamesFontLoaded().then((ok) => {
      if (active && ok) setSurahNamesReady(true);
    });
    return () => {
      active = false;
    };
  }, [surahNamesReady]);

  if (activeSheet === 'none') return null;

  const isAr = settings.language === 'ar';

  const sheetTitleMap: Record<Exclude<HudSheetId, 'none'>, string> = {
    surahs: isAr ? 'الفهرس · السور (١١٤)' : 'Surah Index (114)',
    juz: isAr ? 'الأجزاء والأحزاب (٣٠ جزءاً · ٦٠ حزباً)' : 'Juz & Hizb Quarters',
    pages: isAr ? 'فهرس الصفحات (١–٦٠٤)' : 'Mushaf Pages (1–604)',
    tafseer: isAr ? 'التفسير ولغات الترجمة' : 'Tafseer & Translations',
    reciters: isAr ? 'القراء والتلاوة المتزامنة' : 'Reciters & Synced Audio',
    search: isAr ? 'البحث في الآيات والانتقال السريع' : 'Search Verses & Quick Jump',
    appearance: isAr ? 'الروايات القرآنية والخط والحجم' : 'Riwayat, Scripts & Fonts',
    more: isAr ? 'المزيد · البطاقة والتفسير والأدعية' : 'More · Info, Tafseer & Duas',
  };

  const visiblePageSegments = visiblePages.flatMap((p) =>
    getSegmentsForMushafPage(surahs, p).map((seg) => ({...seg, page: p}))
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={sheetTitleMap[activeSheet]}
      onClick={onCloseSheet}
      className="fixed inset-0 z-50 bg-[#051B14]/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/45 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sheet Header */}
        <div className="px-4 py-3.5 bg-[#0D3B2E] text-[#FBF8F1] border-b border-[#D4AF37]/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#E5C364] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#E5C364] truncate">
              {sheetTitleMap[activeSheet]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCloseSheet}
            data-testid="mushaf-sheet-close"
            aria-label={isAr ? 'إغلاق النافذة' : 'Close sheet'}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FBF8F1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sheet Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* 1. SURAHS INDEX SHEET */}
          {activeSheet === 'surahs' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60 absolute top-3 start-3" />
                <input
                  type="search"
                  value={surahQuery}
                  onChange={(e) => onChangeSurahQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم السورة أو رقمها...' : 'Search Surah...'}
                  className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2 text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <div className="divide-y divide-[#D4AF37]/20 rounded-xl border border-[#D4AF37]/30 bg-white/85 dark:bg-[#0D3227] overflow-hidden">
                {filteredSurahs.map((surah) => {
                  const isActive = activeSurah?.number === surah.number;
                  const startPage = getFirstPageOfSurah(surah);
                  const isMeccan = surah.revelationType === 'Meccan';
                  const paddedId = String(surah.number).padStart(3, '0');
                  return (
                    <button
                      key={surah.number}
                      type="button"
                      onClick={() => {
                        onJumpToSurah(surah);
                        onCloseAllHud();
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0D3B2E] text-[#E5C364]'
                          : 'text-[#0D3B2E] dark:text-[#FBF8F1] hover:bg-[#EFE7D4]/70 dark:hover:bg-[#134E3D]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-clock text-xs font-bold w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center shrink-0">
                          {isAr ? toArabicIndic(surah.number) : surah.number}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5">
                            {surahNamesReady ? (
                              <span
                                dir="rtl"
                                className="font-surah-names text-2xl sm:text-3xl leading-none select-none"
                              >
                                {paddedId}surah
                              </span>
                            ) : (
                              <span className="font-quran text-lg leading-none select-none">
                                {surah.name}
                              </span>
                            )}
                            <span className="text-xs font-semibold opacity-80 truncate">
                              ({surah.name})
                            </span>
                          </div>
                          <div className="text-[11px] opacity-75 mt-0.5 flex items-center gap-1.5">
                            <span>{isMeccan ? 'مكية' : 'مدنية'}</span>
                            <span>·</span>
                            <span>{isAr ? `${toArabicIndic(surah.ayahs.length)} آية` : `${surah.ayahs.length} Ayahs`}</span>
                            <span>·</span>
                            <span>{surah.englishName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {settings.khatmahBookmark?.surah === surah.number && (
                          <Bookmark className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                        )}
                        <span className="font-clock text-xs font-bold px-2.5 py-1 rounded-md border border-[#D4AF37]/30">
                          {isAr ? `ص ${toArabicIndic(startPage)}` : `p. ${startPage}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. JUZ & HIZB QUARTERS SHEET (30 Juz × 60 Hizbs × 4 Quarters) */}
          {activeSheet === 'juz' && (
            <div className="space-y-4">
              {juzSchedule.map((juz) => (
                <div
                  key={juz.juzNumber}
                  className="rounded-xl border border-[#D4AF37]/35 bg-white/90 dark:bg-[#0D3227] overflow-hidden"
                >
                  <div className="bg-[#EFE7D4] dark:bg-[#134E3D] px-4 py-2.5 border-b border-[#D4AF37]/30 flex items-center justify-between gap-2">
                    <span className="font-quran text-lg sm:text-xl font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                      الجزء {toArabicIndic(juz.juzNumber)} · {juz.nameAr}
                    </span>
                    <span className="font-clock text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                      ص {toArabicIndic(juz.startPage)}
                    </span>
                  </div>

                  <div className="divide-y divide-[#D4AF37]/25">
                    {juz.hizbs.map((hizb) => (
                      <div
                        key={hizb.hizbNumber}
                        className="grid grid-cols-4 divide-x divide-x-reverse divide-[#D4AF37]/20"
                      >
                        {hizb.quarters.map((q) => {
                          const isCurrentPage = visiblePages.includes(q.page);
                          return (
                            <button
                              key={q.rubNumber}
                              type="button"
                              onClick={() => {
                                const targetSurahObj = surahs.find((s) => s.number === q.surah);
                                if (targetSurahObj) {
                                  onJumpToSurah(targetSurahObj, q.ayah);
                                } else {
                                  onJumpToPage(q.page);
                                }
                                onCloseAllHud();
                              }}
                              className={`p-2.5 sm:p-3 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                                isCurrentPage
                                  ? 'bg-[#0D3B2E] text-[#E5C364]'
                                  : 'text-[#0D3B2E] dark:text-[#FBF8F1] hover:bg-[#EFE7D4]/70 dark:hover:bg-[#134E3D]/60'
                              }`}
                            >
                              <span className="text-xs sm:text-sm font-bold leading-snug">
                                {q.quarterIndex === 0
                                  ? `الحزب ${toArabicIndic(hizb.hizbNumber)}`
                                  : q.labelAr}
                              </span>
                              <span className="font-clock text-[10px] opacity-75">
                                ص {toArabicIndic(q.page)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 3. PAGES (1–604) SHEET */}
          {activeSheet === 'pages' && (
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const page = Number(pageJumpInput);
                  if (page >= 1 && page <= 604) {
                    onJumpToPage(page);
                    onCloseAllHud();
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={pageJumpInput}
                  onChange={(e) => onChangePageJumpInput(e.target.value)}
                  aria-label="Mushaf page number 1 to 604"
                  placeholder={isAr ? 'اكتب رقم الصفحة (١–٦٠٤)...' : 'Enter page 1–604...'}
                  className="flex-1 bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-sm font-clock text-[#0D3B2E] dark:text-[#FBF8F1]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'انتقال' : 'Go'}
                </button>
              </form>

              <div className="divide-y divide-[#D4AF37]/20 rounded-xl border border-[#D4AF37]/30 bg-white/85 dark:bg-[#0D3227] overflow-hidden">
                {Array.from({length: 604}, (_, idx) => idx + 1).map((pNum) => {
                  const meta = getPageMetaSummary(surahs, pNum);
                  const isCurrent = visiblePages.includes(pNum);
                  const surahNum = meta.primarySurah?.number || 1;
                  const paddedId = String(surahNum).padStart(3, '0');
                  const isMeccan = meta.primarySurah?.revelationType === 'Meccan';
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => {
                        onJumpToPage(pNum);
                        onCloseAllHud();
                      }}
                      className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#0D3B2E] text-[#E5C364]'
                          : 'text-[#0D3B2E] dark:text-[#FBF8F1] hover:bg-[#EFE7D4]/70 dark:hover:bg-[#134E3D]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-clock text-xs font-bold w-10 text-center py-1 rounded-md bg-[#D4AF37]/15 shrink-0">
                          {isAr ? toArabicIndic(pNum) : pNum}
                        </span>
                        {surahNamesReady ? (
                          <span
                            dir="rtl"
                            className="font-surah-names text-2xl leading-none select-none shrink-0"
                          >
                            {paddedId}surah
                          </span>
                        ) : (
                          <span className="font-quran text-base leading-none select-none shrink-0">
                            {meta.primarySurah?.name || ''}
                          </span>
                        )}
                        <span className="text-xs opacity-75 truncate">
                          {isMeccan ? 'مكية' : 'مدنية'} · الجزء {toArabicIndic(meta.juzNumber)}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold opacity-75 shrink-0">
                        {meta.primarySurah?.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. TAFSEER & TRANSLATIONS (494 EDITIONS) */}
          {activeSheet === 'tafseer' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-white/90 dark:bg-[#0D3227] border border-[#D4AF37]/30 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {activeEdition
                      ? `${activeEdition.language} · ${activeEdition.author}`
                      : 'Sahih International'}
                    {activeTranslitEdition ? ` + ${activeTranslitEdition.author}` : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    {activeTranslitEdition && (
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({selectedTranslitId: undefined})}
                        className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-[11px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer"
                      >
                        {isAr ? 'إزالة النطق اللاتيني' : 'Clear Translit'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onChangeViewMode(viewMode === 'translation' ? 'book' : 'translation');
                        onCloseAllHud();
                      }}
                      className="px-3 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-[11px] font-bold cursor-pointer"
                    >
                      {viewMode === 'translation'
                        ? isAr
                          ? 'العودة إلى صفحة المصحف'
                          : 'Back to Mushaf Book'
                        : isAr
                        ? 'عرض السورة كاملة والترجمة'
                        : 'Full Surah + Translation View'}
                    </button>
                  </div>
                </div>

                {/* Live Tafseer / Translation Preview for Verses on Current Mushaf Page(s) */}
                <div className="max-h-56 overflow-y-auto divide-y divide-[#D4AF37]/20 border-t border-[#D4AF37]/20 pt-2 pe-1">
                  {loadingEdition ? (
                    <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#8A6518] dark:text-[#E5C364]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isAr ? 'جارٍ تحميل التفسير والترجمة...' : 'Loading edition...'}</span>
                    </div>
                  ) : (
                    visiblePageSegments.flatMap((seg) =>
                      seg.ayahs.map((ayah) => {
                        const edKey = `${activeEdition?.id || 'local-en-sahih'}:${seg.surah.number}`;
                        const primaryText =
                          activeEdition && activeEdition.source !== 'local'
                            ? editionVersesByKey[edKey]?.[ayah.n] || ''
                            : translationsEn[`${seg.surah.number}:${ayah.n}`] || '';
                        const translitKey = activeTranslitEdition
                          ? `${activeTranslitEdition.id}:${seg.surah.number}`
                          : '';
                        const secondaryText = translitKey
                          ? editionVersesByKey[translitKey]?.[ayah.n] || ''
                          : '';
                        return (
                          <div key={`${seg.surah.number}:${ayah.n}`} className="py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#8A6518] dark:text-[#E5C364]">
                              <span>
                                {seg.surah.name} · الآية {toArabicIndic(ayah.n)}
                              </span>
                            </div>
                            <p className="font-quran text-base text-[#0D3B2E] dark:text-[#FBF8F1]">
                              {stripLeadingBasmalah(seg.surah.number, ayah.n, ayah.t)}
                            </p>
                            {secondaryText && (
                              <p dir="ltr" className="text-xs italic text-[#8A6518] dark:text-[#E5C364]">
                                {secondaryText}
                              </p>
                            )}
                            {primaryText && (
                              <p
                                dir={activeEdition?.direction === 'rtl' ? 'rtl' : 'ltr'}
                                className="text-xs sm:text-sm text-[#0D3B2E]/85 dark:text-[#FBF8F1]/85 leading-relaxed"
                              >
                                {primaryText}
                              </p>
                            )}
                          </div>
                        );
                      })
                    )
                  )}
                </div>
              </div>

              {quranCatalog && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', `الكل (${quranCatalog.editions.length})`],
                        ['tafseer', 'تفسير عربي'],
                        ['translit', 'نطق لاتيني'],
                        ['bn', 'البنغالية'],
                        ['en', 'الإنجليزية'],
                        ['ur', 'الأردية'],
                        ['id', 'الإندونيسية'],
                        ['ps', 'البشتو'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onChangeEditionFilter(key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                          editionFilter === key
                            ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                            : 'bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/25'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60 absolute top-3 start-3" />
                    <input
                      type="search"
                      value={editionQuery}
                      onChange={(e) => onChangeEditionQuery(e.target.value)}
                      placeholder={
                        isAr
                          ? 'ابحث باللغة أو اسم المفسّر أو المترجم...'
                          : 'Search language, scholar, edition...'
                      }
                      className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2 text-sm text-[#0D3B2E] dark:text-[#FBF8F1]"
                    />
                  </div>

                  {editionError && (
                    <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      {editionError}
                    </p>
                  )}

                  <div className="max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pe-1">
                    {filteredEditions.slice(0, 90).map((ed) => {
                      const isActivePrimary =
                        (settings.selectedEditionId || 'local-en-sahih') === ed.id;
                      const isActiveTranslit = settings.selectedTranslitId === ed.id;
                      return (
                        <div
                          key={ed.id}
                          className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${
                            isActivePrimary || isActiveTranslit
                              ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                              : 'bg-white/90 dark:bg-[#0D3227] border-[#D4AF37]/20 text-[#0D3B2E] dark:text-[#FBF8F1]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold truncate">{ed.language}</span>
                              <span className="text-[10px] opacity-80 shrink-0">
                                {ed.kind === 'tafseer'
                                  ? 'تفسير'
                                  : ed.kind === 'transliteration'
                                  ? 'نطق'
                                  : 'ترجمة'}
                              </span>
                            </div>
                            <div className="text-[11px] opacity-85 truncate mt-0.5">{ed.author}</div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateSettings({selectedEditionId: ed.id})}
                              className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                                isActivePrimary
                                  ? 'bg-[#D4AF37] text-[#0D3B2E]'
                                  : 'bg-[#0D3B2E]/10 dark:bg-white/10 hover:bg-[#D4AF37]/25'
                              }`}
                            >
                              {isActivePrimary ? 'مفعّل' : 'اعتماد'}
                            </button>

                            {ed.kind === 'transliteration' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSettings({
                                    selectedTranslitId: isActiveTranslit ? undefined : ed.id,
                                  })
                                }
                                className={`py-1 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  isActiveTranslit
                                    ? 'bg-emerald-600 text-white'
                                    : 'border border-[#D4AF37]/40'
                                }`}
                              >
                                {isActiveTranslit ? 'سطر ثانٍ ✓' : '+ سطر نطق'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. RECITERS & SYNCED AUDIO TRANSPORT SHEET */}
          {activeSheet === 'reciters' && (
            <div className="space-y-4">
              {/* Reading Audio Mode + Transport Bar */}
              <div
                data-testid="synced-quran-player"
                className="rounded-xl bg-white/95 dark:bg-[#0D3227] border border-[#D4AF37]/35 p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#EFE7D4] dark:bg-[#08241C] rounded-lg border border-[#D4AF37]/25">
                    <button
                      type="button"
                      onClick={() => onSwitchReadingMode('audio')}
                      className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                        readingMode === 'audio'
                          ? 'bg-[#0D3B2E] text-[#E5C364]'
                          : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85'
                      }`}
                    >
                      {isAr ? 'التلاوة الصوتية' : 'Audio Mode'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSwitchReadingMode('silent')}
                      className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                        readingMode === 'silent'
                          ? 'bg-[#0D3B2E] text-[#E5C364]'
                          : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85'
                      }`}
                    >
                      {isAr ? 'قراءة صامتة' : 'Silent Mode'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8A6518] dark:text-[#E5C364]">
                    {loadingTimeline ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#CFA33E]" />
                    )}
                    <span data-testid="sync-mode-badge">{syncModeBadgeLabel}</span>
                  </div>
                </div>

                {/* Transport Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onStepSurah(-1)}
                      disabled={(loadedAudioSurah?.number || activeSurah?.number || 1) <= 1}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D4AF37]/35 text-xs font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                      <span>{isAr ? 'سورة سابقة' : 'Prev Surah'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStepVerse(-1)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D4AF37]/35 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Rewind className="w-3.5 h-3.5" />
                      <span>{isAr ? 'آية سابقة' : 'Prev Ayah'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isAnyPlayingSelectedReciter && onToggleGlobalAudio) {
                          onToggleGlobalAudio();
                        } else if (activeSurah) {
                          onPlaySurahAtAyah(activeSurah, selectedAyah || 1);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isAnyPlayingSelectedReciter && isAudioPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isAnyPlayingSelectedReciter && isAudioPlaying
                          ? isAr
                            ? 'إيقاف مؤقت'
                            : 'Pause'
                          : isAr
                          ? 'تشغيل التلاوة'
                          : 'Play'}
                      </span>
                    </button>

                    {isAnyPlayingSelectedReciter && onStopAudio && (
                      <button
                        type="button"
                        onClick={onStopAudio}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                        <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onStepVerse(1)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D4AF37]/35 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isAr ? 'آية تالية' : 'Next Ayah'}</span>
                      <FastForward className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStepSurah(1)}
                      disabled={(loadedAudioSurah?.number || activeSurah?.number || 1) >= 114}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D4AF37]/35 text-xs font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isAr ? 'سورة تالية' : 'Next Surah'}</span>
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Progress Slider */}
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="font-clock text-[11px] font-bold w-14 text-end">
                      {formatDurationHMS(isAnyPlayingSelectedReciter ? audioCurrentTime : 0)}
                    </span>
                    <input
                      type="range"
                      aria-label="Quran recitation seek bar"
                      min={0}
                      max={Math.max(1, isAnyPlayingSelectedReciter ? audioDuration : 1)}
                      step={0.1}
                      disabled={!isAnyPlayingSelectedReciter || audioDuration <= 0}
                      value={
                        isAnyPlayingSelectedReciter
                          ? Math.min(audioCurrentTime, Math.max(1, audioDuration))
                          : 0
                      }
                      onChange={(e) => onSeekAudio?.(Number(e.target.value))}
                      className="w-full accent-[#D4AF37] cursor-pointer disabled:opacity-40"
                    />
                    <span className="font-clock text-[11px] font-bold w-14 opacity-75">
                      {formatDurationHMS(isAnyPlayingSelectedReciter ? audioDuration : 0)}
                    </span>
                  </div>
                </div>

                {/* Repeat Modes */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D4AF37]/20 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#8A6518] dark:text-[#E5C364] flex items-center gap-1">
                      {repeatMode === 'verse' ? (
                        <Repeat1 className="w-3.5 h-3.5" />
                      ) : (
                        <Repeat className="w-3.5 h-3.5" />
                      )}
                      <span>{isAr ? 'التكرار:' : 'Repeat:'}</span>
                    </span>
                    {(
                      [
                        ['none', isAr ? 'بدون' : 'Off'],
                        ['verse', isAr ? 'الآية' : 'Ayah'],
                        ['range', isAr ? 'نطاق آيات' : 'Range'],
                        ['surah', isAr ? 'السورة' : 'Surah'],
                      ] as const
                    ).map(([modeKey, labelText]) => (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => {
                          onChangeRepeatMode(modeKey);
                          if (modeKey === 'range' && activeSurah) {
                            const cur = selectedAyah || liveTrackedAyah || 1;
                            onChangeRepeatRangeStart(cur);
                            onChangeRepeatRangeEnd(Math.min(activeSurah.ayahs.length, cur + 4));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                          repeatMode === modeKey
                            ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                            : 'bg-[#FAF6EC] dark:bg-[#08241C] border-[#D4AF37]/25'
                        }`}
                      >
                        {labelText}
                      </button>
                    ))}
                  </div>

                  {repeatMode === 'range' && activeSurah && (
                    <div className="flex items-center gap-1.5 font-clock">
                      <span>{isAr ? 'من' : 'From'}</span>
                      <input
                        type="number"
                        min={1}
                        max={activeSurah.ayahs.length}
                        value={repeatRangeStart}
                        onChange={(e) => {
                          const v = Math.max(
                            1,
                            Math.min(activeSurah.ayahs.length, Number(e.target.value) || 1)
                          );
                          onChangeRepeatRangeStart(v);
                          if (v > repeatRangeEnd) onChangeRepeatRangeEnd(v);
                        }}
                        className="w-14 bg-white dark:bg-[#08241C] border border-[#D4AF37]/40 rounded-lg px-2 py-1 text-center font-bold"
                      />
                      <span>{isAr ? 'إلى' : 'To'}</span>
                      <input
                        type="number"
                        min={1}
                        max={activeSurah.ayahs.length}
                        value={repeatRangeEnd}
                        onChange={(e) => {
                          const v = Math.max(
                            repeatRangeStart,
                            Math.min(activeSurah.ayahs.length, Number(e.target.value) || 1)
                          );
                          onChangeRepeatRangeEnd(v);
                        }}
                        className="w-14 bg-white dark:bg-[#08241C] border border-[#D4AF37]/40 rounded-lg px-2 py-1 text-center font-bold"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Reciters Tabs: Full Surah (246) vs Ayah-by-Ayah (20) */}
              {(quranCatalog?.ayahReciters?.length || 0) > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeReciterDrawerTab('surah')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      reciterDrawerTab === 'surah'
                        ? 'bg-[#0D3B2E] text-[#E5C364]'
                        : 'bg-[#EFE7D4] dark:bg-[#0D3227]'
                    }`}
                  >
                    {isAr ? `قراء السور الكاملة (${reciters.length})` : `Surah Reciters (${reciters.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeReciterDrawerTab('ayah')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      reciterDrawerTab === 'ayah'
                        ? 'bg-[#0D3B2E] text-[#E5C364]'
                        : 'bg-[#EFE7D4] dark:bg-[#0D3227]'
                    }`}
                  >
                    {isAr
                      ? `قراء الآيات المنفردة (${quranCatalog?.ayahReciters.length || 0})`
                      : `Ayah Reciters (${quranCatalog?.ayahReciters.length || 0})`}
                  </button>
                </div>
              )}

              {reciterDrawerTab === 'ayah' && quranCatalog ? (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#0D3B2E]/50 absolute top-2.5 start-3" />
                    <input
                      type="search"
                      value={ayahReciterQuery}
                      onChange={(e) => onChangeAyahReciterQuery(e.target.value)}
                      placeholder={isAr ? 'ابحث عن قارئ آية...' : 'Search ayah reciter...'}
                      className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl ps-8 pe-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pe-1">
                    {filteredAyahReciters.map((arRec) => {
                      const isActive = activeAyahReciter?.id === arRec.id;
                      return (
                        <button
                          key={arRec.id}
                          type="button"
                          onClick={() => onUpdateSettings({selectedAyahReciterId: arRec.id})}
                          className={`text-start px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                            isActive
                              ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                              : 'bg-white/90 dark:bg-[#0D3227] border-[#D4AF37]/20'
                          }`}
                        >
                          <div className="font-bold truncate">{arRec.nameEn}</div>
                          <div className="text-[10px] opacity-75">
                            {arRec.reading.toUpperCase()} · {arRec.bitrateKbps} kbps
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                        {isAr
                          ? `${filteredReciters.length} قارئاً · ${totalMoshafsCount} مصحفاً`
                          : `${filteredReciters.length} reciters · ${totalMoshafsCount} Moshafs`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onToggleShowAddReciter}
                          className="px-2.5 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isAr ? 'إضافة قارئ' : 'Add'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onSyncOnlineReciters}
                          disabled={syncingReciters}
                          className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${syncingReciters ? 'animate-spin' : ''}`} />
                          <span>{isAr ? 'تحديث' : 'Sync'}</span>
                        </button>
                      </div>
                    </div>

                    {reciterSyncNotice && (
                      <p className="text-[11px] font-semibold text-[#0D3B2E] dark:text-[#E5C364]">
                        {reciterSyncNotice}
                      </p>
                    )}

                    {showAddReciter && (
                      <form
                        onSubmit={onAddCustomReciter}
                        className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 p-3 space-y-2"
                      >
                        <input
                          type="text"
                          value={customReciterNameAr}
                          onChange={(e) => onChangeCustomReciterNameAr(e.target.value)}
                          placeholder={isAr ? 'اسم القارئ بالعربية' : 'Arabic Name'}
                          className="w-full bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={customReciterNameEn}
                            onChange={(e) => onChangeCustomReciterNameEn(e.target.value)}
                            placeholder={isAr ? 'الإنجليزي (اختياري)' : 'English Name'}
                            className="w-full bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            value={customMoshafName}
                            onChange={(e) => onChangeCustomMoshafName(e.target.value)}
                            placeholder={isAr ? 'الرواية' : 'Riwayah'}
                            className="w-full bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <input
                          type="url"
                          dir="ltr"
                          value={customServerUrl}
                          onChange={(e) => onChangeCustomServerUrl(e.target.value)}
                          placeholder="https://server8.mp3quran.net/afs/"
                          className="w-full bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-lg px-2.5 py-1.5 text-xs font-clock"
                        />
                        {customReciterError && (
                          <p role="alert" className="text-[11px] font-semibold text-rose-600">
                            {customReciterError}
                          </p>
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={onToggleShowAddReciter}
                            className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/30 text-xs cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0D3B2E] text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'حفظ' : 'Save'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onChangeReciterSyncFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          reciterSyncFilter === 'all'
                            ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                            : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/30'
                        }`}
                      >
                        {isAr ? `جميع القراء (${reciters.length})` : `All (${reciters.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeReciterSyncFilter('word_sync')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          reciterSyncFilter === 'word_sync'
                            ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                            : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/30'
                        }`}
                      >
                        {isAr ? 'تتبع كلمة بكلمة ✓' : 'Word Sync ✓'}
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-[#0D3B2E]/50 absolute top-2.5 start-3" />
                      <input
                        type="search"
                        value={reciterQuery}
                        onChange={(e) => onChangeReciterQuery(e.target.value)}
                        placeholder={isAr ? 'ابحث باسم القارئ...' : 'Search reciter...'}
                        className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2 text-xs"
                      />
                    </div>

                    <div className="max-h-60 overflow-y-auto space-y-1.5 pe-1">
                      {filteredReciters.map((reciter) => {
                        const isSelected = selectedReciter?.id === reciter.id;
                        const firstMoshaf = getPreferredMoshaf(reciter) || reciter.moshaf[0];
                        const hasWordSync = reciter.moshaf.some(
                          (m) => getQcomMapping(reciter.id, m.id)?.hasWordSegments
                        );
                        return (
                          <div
                            key={reciter.id}
                            className={`rounded-xl border flex items-center justify-between gap-1 ${
                              isSelected
                                ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                                : 'bg-white/90 dark:bg-[#0D3227] border-[#D4AF37]/20'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onSelectReciterPreservingVerse(reciter, firstMoshaf || undefined)
                              }
                              className="flex-1 min-w-0 text-start px-3 py-2 cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs sm:text-sm font-bold truncate">
                                    {isAr ? reciter.nameAr : reciter.nameEn}
                                  </span>
                                  {hasWordSync && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4AF37]/25 shrink-0">
                                      كلمة بكلمة
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] opacity-75 truncate">
                                  {firstMoshaf?.name || ''}
                                </div>
                              </div>
                              <Headphones className="w-3.5 h-3.5 shrink-0" />
                            </button>
                            {reciter.id < 0 && (
                              <button
                                type="button"
                                onClick={() => onDeleteCustomReciter(reciter.id)}
                                className="p-2 text-rose-500 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Moshaf Selector & Offline Audio Cache */}
                  <div className="lg:col-span-6 space-y-2.5">
                    {selectedReciter && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs sm:text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                              {isAr ? selectedReciter.nameAr : selectedReciter.nameEn}
                            </div>
                            <div className="text-[11px] opacity-75">{selectedMoshaf?.name}</div>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(batchProgress)}
                            onClick={onBatchDownloadShortSurahs}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" />
                            <span>
                              {batchProgress
                                ? `${batchProgress.done}/${batchProgress.total}`
                                : isAr
                                ? 'حفظ أول ١٠ سور'
                                : 'Save 10 Offline'}
                            </span>
                          </button>
                        </div>

                        {selectedReciter.moshaf.length > 1 && (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedReciter.moshaf.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => onSelectReciterPreservingVerse(selectedReciter, m)}
                                className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  selectedMoshaf?.id === m.id
                                    ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                                    : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/30'
                                }`}
                              >
                                {m.name}
                              </button>
                            ))}
                          </div>
                        )}

                        {downloadError && (
                          <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                            {downloadError}
                          </p>
                        )}

                        <div className="max-h-60 overflow-y-auto space-y-1.5 pe-1">
                          {surahs.map((surah) => {
                            const moshafId =
                              selectedMoshaf?.id || selectedReciter.moshaf[0]?.id || 0;
                            const key = buildSurahAudioKey(
                              selectedReciter.id,
                              moshafId,
                              surah.number
                            );
                            const isSaved = cachedKeys.has(key);
                            const isDownloading = downloadingKey === key;

                            return (
                              <div
                                key={surah.number}
                                className="rounded-lg bg-white/90 dark:bg-[#0D3227] border border-[#D4AF37]/20 px-2.5 py-1.5 flex items-center justify-between gap-2"
                              >
                                <span className="font-quran text-sm font-bold truncate">
                                  {surah.number}. {surah.name}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {isSaved ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onDownloadSurah(surah)}
                                      disabled={isDownloading}
                                      className="p-1.5 rounded-lg border border-[#D4AF37]/35 cursor-pointer"
                                    >
                                      {isDownloading ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Download className="w-3 h-3" />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onJumpToSurah(surah);
                                      onPlaySurah(surah);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>{labels.play}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. AYAH SEARCH & DIRECT VERSE JUMPER */}
          {activeSheet === 'search' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-[#0D3B2E]/50 absolute top-3 start-3" />
                <input
                  type="search"
                  value={ayahSearchQuery}
                  onChange={(e) => onChangeAyahSearchQuery(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث بكلمة أو جملة في آيات القرآن الكريم...'
                      : 'Search Arabic Quran verses...'
                  }
                  className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2.5 text-sm"
                />
              </div>

              {globalAyahMatches.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
                  <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                    {isAr
                      ? `نتائج البحث (${globalAyahMatches.length})`
                      : `Results (${globalAyahMatches.length})`}
                  </div>
                  {globalAyahMatches.map((m) => (
                    <button
                      key={`${m.surah}:${m.ayah}`}
                      type="button"
                      onClick={() => {
                        const targetSurahObj = surahs.find((s) => s.number === m.surah);
                        if (targetSurahObj) onJumpToSurah(targetSurahObj, m.ayah);
                        onChangeAyahSearchQuery('');
                        onCloseAllHud();
                      }}
                      className="w-full text-start p-3 rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/25 hover:border-[#D4AF37] cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                        {m.surahName} · الآية {toArabicIndic(m.ayah)} · صفحة {toArabicIndic(m.page)}
                      </div>
                      <p className="font-quran text-base text-[#0D3B2E] dark:text-[#FBF8F1]">
                        {m.text}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                activeSurah && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                      {isAr
                        ? `الانتقال السريع إلى آيات ${activeSurah.name} (${toArabicIndic(activeSurah.ayahs.length)} آية)`
                        : `Jump to Ayah in ${activeSurah.englishName}`}
                    </div>
                    <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 max-h-64 overflow-y-auto pe-1">
                      {activeSurah.ayahs.map((ay) => (
                        <button
                          key={ay.n}
                          type="button"
                          onClick={() => {
                            onJumpToSurah(activeSurah, ay.n);
                            onCloseAllHud();
                          }}
                          className={`py-2 rounded-lg font-clock text-xs font-bold border cursor-pointer ${
                            selectedAyah === ay.n
                              ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                              : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25 hover:border-[#D4AF37]'
                          }`}
                        >
                          {isAr ? toArabicIndic(ay.n) : ay.n}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* 7. RIWAYAT, SCRIPTS, FONTS & SIZE */}
          {activeSheet === 'appearance' && (
            <div className="space-y-5">
              {/* Font Size Controls */}
              <div className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    {isAr ? 'حجم خط المصحف' : 'Mushaf Font Size'}
                  </div>
                  <div className="text-[11px] opacity-75">
                    {isAr
                      ? 'يكبر أو يصغر النص مباشرة داخل صفحات الكتاب'
                      : 'Adjusts readability directly on the book pages'}
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/35 rounded-xl px-3 py-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({quranFontSize: Math.max(20, settings.quranFontSize - 2)})
                    }
                    className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4 text-[#0D3B2E] dark:text-[#E5C364]" />
                  </button>
                  <span className="font-clock text-sm font-bold px-2">
                    {settings.quranFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({quranFontSize: Math.min(44, settings.quranFontSize + 2)})
                    }
                    className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4 text-[#0D3B2E] dark:text-[#E5C364]" />
                  </button>
                </div>
              </div>

              {/* Built-in Mushaf Styles */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                  {isAr ? 'خط مصحف المدينة الأساسي (حفص)' : 'Primary Madinah Mushaf (Hafs)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBuiltinFontStyle('qpc_v2');
                      onUpdateSettings({
                        selectedScriptId: 'local-uthmani',
                        selectedFontId: undefined,
                      });
                    }}
                    className={`p-3 rounded-xl border text-start cursor-pointer ${
                      fontStyle === 'qpc_v2' &&
                      (!activeScript || activeScript.source === 'local') &&
                      !activeFontItem
                        ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                        : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {isAr ? 'خط مصحف المدينة المطابق (QPC V2)' : 'Madinah Mushaf QPC V2'}
                    </div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      {isAr
                        ? 'مصحف ١٥ سطراً مطابق لنسخة مجمع الملك فهد بالكامل'
                        : 'Exact 15-line King Fahd Complex Mushaf'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBuiltinFontStyle('uthmani');
                      onUpdateSettings({
                        selectedScriptId: 'local-uthmani',
                        selectedFontId: undefined,
                      });
                    }}
                    className={`p-3 rounded-xl border text-start cursor-pointer ${
                      fontStyle === 'uthmani' &&
                      (!activeScript || activeScript.source === 'local') &&
                      !activeFontItem
                        ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                        : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {isAr ? 'الرسم العثماني الموحد (أميري قرآن - أوفلاين)' : 'Amiri Quran Offline'}
                    </div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      {isAr
                        ? 'نص قرآني كامل الحركات والضبط يعمل بدون إنترنت'
                        : 'Complete offline Uthmani calligraphy'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Riwayat Scripts */}
              {quranCatalog && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                    {isAr
                      ? 'الروايات القرآنية المتواترة (تُعرض مباشرة داخل المصحف)'
                      : 'Quran Riwayat (Rendered directly inside Mushaf book)'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {quranCatalog.scripts
                      .filter((s) => s.id !== 'local-uthmani')
                      .map((sc) => {
                        const isSelected = activeScript?.id === sc.id;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => {
                              onSelectBuiltinFontStyle('uthmani');
                              onUpdateSettings({
                                selectedScriptId: sc.id,
                                selectedFontId: sc.fontId || 'amiri-quran',
                              });
                            }}
                            className={`p-2.5 rounded-xl border text-start cursor-pointer ${
                              isSelected
                                ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                                : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25 hover:border-[#D4AF37]'
                            }`}
                          >
                            <div className="text-xs font-bold">
                              {isAr ? sc.labelAr : sc.labelEn}
                            </div>
                            <div className="text-[11px] opacity-75 mt-0.5">{sc.riwayah}</div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Curated Arabic Fonts */}
              {quranCatalog && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                    {isAr ? 'الخطوط القرآنية المعتمدة' : 'Curated Quran Fonts'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {quranCatalog.fonts.map((f) => {
                      const isSelected = activeFontItem?.id === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            onSelectBuiltinFontStyle('uthmani');
                            onUpdateSettings({selectedFontId: f.id});
                          }}
                          className={`p-2.5 rounded-xl border text-start cursor-pointer ${
                            isSelected
                              ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                              : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25 hover:border-[#D4AF37]'
                          }`}
                        >
                          <div className="text-xs font-bold">{isAr ? f.labelAr : f.name}</div>
                          <div className="text-[10px] opacity-75">{f.designer}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 8. MORE SHEET (BITAQAH, TAFSEER MUYASSAR, QURANIC DUAS, KHATAM DUA) */}
          {activeSheet === 'more' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['bitaqah', 'بطاقة السورة التعريفية'],
                    ['tafseer_muyassar', 'تفسير الجلالين وغريب القرآن'],
                    ['quran_duas', 'أدعية من القرآن الكريم'],
                    ['khatam_dua', 'دعاء ختم القرآن الكريم'],
                  ] as const
                ).map(([tabKey, tabLabel]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => onChangeMoreTab(tabKey)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                      moreTab === tabKey
                        ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                        : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25'
                    }`}
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>

              {moreTab === 'bitaqah' && (
                <div className="space-y-3">
                  {activeBitaqah ? (
                    <div className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF37]/20 pb-2.5">
                        <div>
                          <div className="font-quran text-xl font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                            سورة {activeBitaqah.nameArabic}
                          </div>
                          <div className="text-xs opacity-75">
                            {activeBitaqah.revelationType} · {toArabicIndic(activeBitaqah.ayahsCount)} آية ·{' '}
                            {activeBitaqah.wordsCount.toLocaleString('ar-EG')} كلمة ·{' '}
                            {activeBitaqah.lettersCount.toLocaleString('ar-EG')} حرف
                          </div>
                        </div>
                        {activeBitaqah.audioUrl && onPlayCardAudio && (
                          <button
                            type="button"
                            onClick={() =>
                              onPlayCardAudio(
                                activeBitaqah.audioUrl!,
                                `بطاقة سورة ${activeBitaqah.nameArabic}`,
                                activeBitaqah.generalPurpose
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>استماع للبطاقة</span>
                          </button>
                        )}
                      </div>

                      {activeBitaqah.generalPurpose && (
                        <div className="text-sm leading-relaxed">
                          <span className="font-bold text-[#8A6518] dark:text-[#E5C364]">
                            مقصدها العام:{' '}
                          </span>
                          {activeBitaqah.generalPurpose}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-6">
                        {activeBitaqah.nameMeaning && (
                          <div className="rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              معنى اسمها
                            </div>
                            <div>{activeBitaqah.nameMeaning}</div>
                          </div>
                        )}
                        {activeBitaqah.nameReason && (
                          <div className="rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              سبب تسميتها
                            </div>
                            <div>{activeBitaqah.nameReason}</div>
                          </div>
                        )}
                        {activeBitaqah.otherNames && (
                          <div className="rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              أسماؤها
                            </div>
                            <div>{activeBitaqah.otherNames}</div>
                          </div>
                        )}
                        {activeBitaqah.revelationReason && (
                          <div className="rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              سبب نزولها
                            </div>
                            <div>{activeBitaqah.revelationReason}</div>
                          </div>
                        )}
                        {activeBitaqah.virtue && (
                          <div className="md:col-span-2 rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              فضل السورة
                            </div>
                            <div>{activeBitaqah.virtue}</div>
                          </div>
                        )}
                        {activeBitaqah.occasions && (
                          <div className="md:col-span-2 rounded-lg bg-[#FAF6EC] dark:bg-[#08241C] p-3 border border-[#D4AF37]/20">
                            <div className="font-bold text-[#8A6518] dark:text-[#E5C364] mb-1">
                              مناسباتها وموضوعاتها
                            </div>
                            <div>{activeBitaqah.occasions}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {moreTab === 'tafseer_muyassar' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeArabicTafseerId('fawaz:ara-jalaladdinalmah')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        arabicTafseerId === 'fawaz:ara-jalaladdinalmah'
                          ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                          : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25'
                      }`}
                    >
                      تفسير الجلالين
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeArabicTafseerId('fawaz:ara-sirajtafseer')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        arabicTafseerId === 'fawaz:ara-sirajtafseer'
                          ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                          : 'bg-white dark:bg-[#0D3227] border-[#D4AF37]/25'
                      }`}
                    >
                      السراج في بيان غريب القرآن
                    </button>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 divide-y divide-[#D4AF37]/20 max-h-96 overflow-y-auto px-4">
                    {visiblePageSegments.flatMap((seg) =>
                      seg.ayahs.map((ayah) => {
                        const tafseerText =
                          editionVersesByKey[`${arabicTafseerId}:${seg.surah.number}`]?.[ayah.n] ||
                          '';
                        return (
                          <div key={`taf-${seg.surah.number}:${ayah.n}`} className="py-3 space-y-1.5">
                            <div className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                              {seg.surah.name} · الآية {toArabicIndic(ayah.n)}
                            </div>
                            <p className="font-quran text-lg text-[#0D3B2E] dark:text-[#FBF8F1]">
                              {stripLeadingBasmalah(seg.surah.number, ayah.n, ayah.t)}
                            </p>
                            <p className="font-adhkar text-sm text-[#0D3B2E]/90 dark:text-[#FBF8F1]/90 leading-relaxed">
                              {tafseerText || 'جارٍ تحميل التفسير...'}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {moreTab === 'quran_duas' && (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pe-1">
                  {QURANIC_DUAS.map((dua) => (
                    <div
                      key={dua.id}
                      className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/30 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                          {dua.titleAr}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const s = surahs.find((item) => item.number === dua.surahNumber);
                            if (s) onJumpToSurah(s, dua.ayahNumber);
                            onCloseAllHud();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          الانتقال إلى الآية
                        </button>
                      </div>
                      <p className="font-quran text-xl text-[#0D3B2E] dark:text-[#FBF8F1] leading-[2.1]">
                        {dua.arabic}
                      </p>
                      <div className="text-[11px] opacity-75">{dua.referenceAr}</div>
                    </div>
                  ))}
                </div>
              )}

              {moreTab === 'khatam_dua' && (
                <div className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 p-5 space-y-4 text-center">
                  <div className="font-quran text-2xl font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                    دُعَاءُ خَتْمِ القُرْآنِ الكَرِيمِ
                  </div>
                  <div className="space-y-3 text-right font-adhkar text-lg sm:text-xl leading-[2.15] text-[#0D3B2E] dark:text-[#FBF8F1]">
                    {KHATAM_QURAN_DUA.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Re-export icons used by QuranView HUD bar cleanly from one place
export const HUD_BAR_ICONS = {
  List,
  Layers,
  ScrollText,
  Languages,
  Headphones,
  Search,
  Sliders,
  Bookmark,
  Compass,
  MapPin,
  Globe,
};
