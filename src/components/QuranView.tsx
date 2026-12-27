import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Home,
  Languages,
  Loader2,
  Menu,
  Play,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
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
import {findMushafPageTarget} from '../utils/islamicDatasets';
import {groupAyahsByMushafPage, stripLeadingBasmalah} from '../utils/mushafTracking';
import {
  buildSurahAudioKey,
  getQuranSurahBlob,
  listCachedSurahKeys,
  saveQuranSurahBlob,
} from '../utils/offlineDb';
import {
  ensureSurahNamesFontLoaded,
  getFirstPageOfSurah,
  getPageMetaSummary,
  getQpcFontFamily,
  getSegmentsForMushafPage,
  groupQpcVersesByLine,
  hasQpcFontFailed,
  isQpcFontLoaded,
  isSurahNamesFontLoaded,
  loadQpcPageFont,
  type QpcVerse,
} from '../utils/qpcMushaf';
import {
  buildAyahAudioUrlFromTemplate,
  ensureQuranFontLoaded,
  fetchChapterEditionMap,
  fetchChapterScriptMap,
} from '../utils/quranCatalog';
import {
  buildEstimatedSurahTimeline,
  buildJuzHizbSchedule,
  evaluateRepeatStep,
  fetchSurahSyncTimeline,
  findActiveSyncPosition,
  getAdjacentAyahNumber,
  getAutoMushafBookMode,
  getMp3QuranSurahUrl,
  getPreferredMoshaf,
  getQcomMapping,
  getSpreadPagePair,
  getVerseStartSeconds,
  isPageVisibleInLayout,
  tokenizeVerseForWordSync,
} from '../utils/quranSync';
import {BismillahCalligraphy} from './BismillahCalligraphy';
import {
  HUD_BAR_ICONS,
  MushafHudSheets,
  toArabicIndic,
  type HudSheetId,
  type MoreSheetTab,
} from './MushafHudSheets';

interface QuranViewProps {
  initialSurah?: number;
  initialAyah?: number;
  initialOpenReciters?: boolean;
  settings: AppSettings;
  labels: UILabels;
  activeAudioTrackId?: string;
  activeAudioSrc?: string;
  isAudioPlaying?: boolean;
  audioCurrentTime?: number;
  audioDuration?: number;
  onSeekAudio?: (seconds: number) => void;
  onStopAudio?: () => void;
  onToggleGlobalAudio?: () => void;
  onSetAudioLoop?: (loop: boolean) => void;
  onUpdateQuranContext?: (patch: {
    activeAyahNumber?: number;
    activeWordPosition?: number;
    syncModeLabel?: string;
  }) => void;
  onRegisterQuranHandlers?: (handlers: {
    stepVerse: (delta: 1 | -1) => void;
    stepSurah: (delta: 1 | -1) => void;
    onEnded: () => void;
  }) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onPlaySurahAudio: (opts: {
    reciter: ReciterItem;
    surah: QuranSurah;
    blobUrl?: string;
    remoteUrl: string;
    isOfflineCached: boolean;
    startAtSec?: number;
    loop?: boolean;
    activeAyahNumber?: number;
    syncModeLabel?: string;
  }) => void;
  onPlayCardAudio?: (url: string, title: string, fallbackText: string) => void;
  onExitQuran?: () => void;
  isMobile?: boolean;
  isMobileLandscape?: boolean;
  isTablet?: boolean;
  useSinglePageMushaf?: boolean;
  canShowSpread?: boolean;
  onRevealMobileAudio?: () => void;
}

function renderAyahWithEndMedallion(
  text: string,
  ayahNum: number,
  isBookmarked: boolean,
  liveWordPosition?: number
): React.ReactNode {
  const tokens = tokenizeVerseForWordSync(text);
  if (tokens.length === 0) return null;
  const lastIdx = tokens.length - 1;

  return (
    <>
      {tokens.map((tok, idx) => {
        const isLast = idx === lastIdx;
        const isWordHighlighted =
          typeof liveWordPosition === 'number' && tok.wordPosition === liveWordPosition;

        const wordNode = (
          <span
            data-word-pos={tok.wordPosition}
            className={
              isWordHighlighted
                ? 'rounded px-1 bg-[#D4AF37]/42 dark:bg-[#E5C364]/35 text-[#07231B] dark:text-white underline decoration-[#B8862D] decoration-2 underline-offset-4 transition-colors'
                : undefined
            }
          >
            {tok.text}
          </span>
        );

        if (isLast) {
          return (
            <span key={idx} className="whitespace-nowrap">
              {wordNode}
              <span
                className={`inline-block mx-1.5 font-quran select-none ${
                  isBookmarked
                    ? 'text-[#0D3B2E] dark:text-[#FFD966] font-bold'
                    : 'text-[#B8862D] dark:text-[#E5C364]'
                }`}
                style={{fontSize: '0.78em'}}
              >
                ﴿{toArabicIndic(ayahNum)}﴾
              </span>
            </span>
          );
        }

        return (
          <React.Fragment key={idx}>
            {wordNode}{' '}
          </React.Fragment>
        );
      })}
    </>
  );
}

const CUSTOM_RECITERS_KEY = 'hisn_al_waqt_custom_reciters_v1';
const LAST_MUSHAF_POS_KEY = 'hisn_al_waqt_last_mushaf_v1';
const FULL_SURAH_LIST = Array.from({length: 114}, (_, i) => String(i + 1)).join(',');

function loadLastMushafPos(): {page?: number; surah?: number; ayah?: number} {
  try {
    const raw = localStorage.getItem(LAST_MUSHAF_POS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLastMushafPos(page: number, surah: number, ayah?: number) {
  try {
    localStorage.setItem(LAST_MUSHAF_POS_KEY, JSON.stringify({page, surah, ayah}));
  } catch {
    // ignore quota error
  }
}

interface CachedQuranBundle {
  surahs: QuranSurah[];
  translationsEn: Record<string, string>;
  baseReciters: ReciterItem[];
  albitaqatList: SurahBitaqah[];
  quranCatalog: QuranCatalogData | null;
  quranInfo: QuranInfoData | null;
}

let cachedQuranBundle: CachedQuranBundle | null = null;
const cachedQpcPagesMap: Record<number, QpcVerse[]> = {};
const cachedQpcDataFailed = new Set<number>();

function loadCustomReciters(): ReciterItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_RECITERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReciterItem[]) : [];
  } catch {
    return [];
  }
}

function saveCustomReciters(list: ReciterItem[]) {
  try {
    localStorage.setItem(CUSTOM_RECITERS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export const QuranView: React.FC<QuranViewProps> = ({
  initialSurah,
  initialAyah,
  initialOpenReciters,
  settings,
  labels,
  activeAudioTrackId,
  activeAudioSrc,
  isAudioPlaying,
  audioCurrentTime = 0,
  audioDuration = 0,
  onSeekAudio,
  onStopAudio,
  onToggleGlobalAudio,
  onSetAudioLoop,
  onUpdateQuranContext,
  onRegisterQuranHandlers,
  onUpdateSettings,
  onPlaySurahAudio,
  onPlayCardAudio,
  onExitQuran,
  isMobile = false,
  isMobileLandscape = false,
  isTablet = false,
  useSinglePageMushaf,
  canShowSpread,
  onRevealMobileAudio,
}) => {
  const singlePageMode = useSinglePageMushaf ?? isMobile;
  const allowSpread = canShowSpread ?? !singlePageMode;
  const isAr = settings.language === 'ar';

  const [readingMode, setReadingMode] = useState<'audio' | 'silent'>('audio');
  const [viewMode, setViewMode] = useState<'book' | 'translation'>('book');
  const [hudOpen, setHudOpen] = useState<boolean>(Boolean(initialOpenReciters));
  const [activeSheet, setActiveSheet] = useState<HudSheetId>(
    initialOpenReciters ? 'reciters' : 'none'
  );
  const [moreTab, setMoreTab] = useState<MoreSheetTab>('bitaqah');
  const [arabicTafseerId, setArabicTafseerId] = useState<string>('fawaz:ara-jalaladdinalmah');
  const [fontStyle, setFontStyle] = useState<'qpc_v2' | 'uthmani'>('qpc_v2');

  const [surahs, setSurahs] = useState<QuranSurah[]>(() => cachedQuranBundle?.surahs || []);
  const [translationsEn, setTranslationsEn] = useState<Record<string, string>>(
    () => cachedQuranBundle?.translationsEn || {}
  );
  const [baseReciters, setBaseReciters] = useState<ReciterItem[]>(
    () => cachedQuranBundle?.baseReciters || []
  );
  const [customReciters, setCustomReciters] = useState<ReciterItem[]>(() => loadCustomReciters());
  const [albitaqatList, setAlbitaqatList] = useState<SurahBitaqah[]>(
    () => cachedQuranBundle?.albitaqatList || []
  );

  const [showAddReciter, setShowAddReciter] = useState(false);
  const [customReciterNameAr, setCustomReciterNameAr] = useState('');
  const [customReciterNameEn, setCustomReciterNameEn] = useState('');
  const [customMoshafName, setCustomMoshafName] = useState('حفص عن عاصم - مرتل');
  const [customServerUrl, setCustomServerUrl] = useState('');
  const [customReciterError, setCustomReciterError] = useState<string | null>(null);
  const [syncingReciters, setSyncingReciters] = useState(false);
  const [reciterSyncNotice, setReciterSyncNotice] = useState<string | null>(null);

  const savedMushafRef = useRef(loadLastMushafPos());
  const [activeSurahNum, setActiveSurahNum] = useState<number>(
    initialSurah || savedMushafRef.current.surah || settings.khatmahBookmark?.surah || 1
  );
  const [activePage, setActivePage] = useState<number>(
    savedMushafRef.current.page && savedMushafRef.current.page >= 1 && savedMushafRef.current.page <= 604
      ? savedMushafRef.current.page
      : 1
  );
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [selectedAyah, setSelectedAyah] = useState<number | undefined>(
    initialAyah ?? savedMushafRef.current.ayah
  );
  const [mobileZoom, setMobileZoom] = useState<number>(1);
  const [mobileFlip, setMobileFlip] = useState<{
    targetPage: number;
    direction: 'next' | 'prev';
    progress: number;
    phase: 'dragging' | 'completing' | 'canceling';
  } | null>(null);
  const touchStartRef = useRef<{x: number; y: number; time: number; width: number} | null>(null);
  const touchLockedRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const didDragRef = useRef(false);
  const isEdgeDragRef = useRef(false);
  const flipTimerRef = useRef<number | null>(null);
  const lastAppliedInitialKeyRef = useRef<string | null>(null);

  const clearMobileFlipTimer = () => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
    };
  }, []);

  // Persist current Mushaf reading position so rotating, leaving, or toggling player never resets page
  useEffect(() => {
    if (activePage >= 1 && activePage <= 604) {
      saveLastMushafPos(activePage, activeSurahNum, selectedAyah);
    }
  }, [activePage, activeSurahNum, selectedAyah]);

  const [quranCatalog, setQuranCatalog] = useState<QuranCatalogData | null>(
    () => cachedQuranBundle?.quranCatalog || null
  );
  const [quranInfo, setQuranInfo] = useState<QuranInfoData | null>(
    () => cachedQuranBundle?.quranInfo || null
  );
  const [editionFilter, setEditionFilter] = useState<
    'all' | 'tafseer' | 'translit' | 'bn' | 'en' | 'ur' | 'id' | 'ps'
  >('all');
  const [editionQuery, setEditionQuery] = useState('');
  const [editionVersesByKey, setEditionVersesByKey] = useState<
    Record<string, Record<number, string>>
  >({});
  const [loadingEdition, setLoadingEdition] = useState(false);
  const [editionError, setEditionError] = useState<string | null>(null);

  // Per-(scriptId:surahNumber) verse cache so multi-Surah pages render every Surah's Riwayah cleanly
  const [scriptVersesByKey, setScriptVersesByKey] = useState<
    Record<string, Record<number, string>>
  >({});
  const [loadingScript, setLoadingScript] = useState(false);
  const [loadedFontFamily, setLoadedFontFamily] = useState<string | null>(null);

  const [reciterDrawerTab, setReciterDrawerTab] = useState<'surah' | 'ayah'>('surah');
  const [reciterSyncFilter, setReciterSyncFilter] = useState<'all' | 'word_sync'>('all');
  const [ayahReciterQuery, setAyahReciterQuery] = useState('');

  const [qpcPagesCache, setQpcPagesCache] = useState<Record<number, QpcVerse[]>>(
    () => ({...cachedQpcPagesMap})
  );
  const [qpcFontReady, setQpcFontReady] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    for (const key of Object.keys(cachedQpcPagesMap)) {
      const pNum = Number(key);
      if (isQpcFontLoaded(pNum)) initial[pNum] = true;
    }
    if (isQpcFontLoaded(1)) initial[1] = true;
    if (isQpcFontLoaded(2)) initial[2] = true;
    return initial;
  });
  const [qpcFontFailed, setQpcFontFailed] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    for (const key of Object.keys(cachedQpcPagesMap)) {
      const pNum = Number(key);
      if (hasQpcFontFailed(pNum)) initial[pNum] = true;
    }
    return initial;
  });
  const [qpcDataFailed, setQpcDataFailed] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    for (const pNum of cachedQpcDataFailed) {
      initial[pNum] = true;
    }
    return initial;
  });
  const [surahNamesReady, setSurahNamesReady] = useState<boolean>(() => isSurahNamesFontLoaded());
  const [loadingPageLayout, setLoadingPageLayout] = useState(false);

  const [syncTimelinesByKey, setSyncTimelinesByKey] = useState<Record<string, SurahSyncTimeline>>(
    {}
  );
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [repeatMode, setRepeatMode] = useState<QuranRepeatMode>('none');
  const [repeatRangeStart, setRepeatRangeStart] = useState<number>(1);
  const [repeatRangeEnd, setRepeatRangeEnd] = useState<number>(7);

  const [loadingQuran, setLoadingQuran] = useState<boolean>(() => !cachedQuranBundle);
  const [surahQuery, setSurahQuery] = useState('');
  const [ayahSearchQuery, setAyahSearchQuery] = useState('');
  const [reciterQuery, setReciterQuery] = useState('');
  const [cachedKeys, setCachedKeys] = useState<Set<string>>(new Set());
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{done: number; total: number} | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const ayahElRefs = useRef<Record<string, HTMLElement | null>>({});
  const lastAutoTrackedKeyRef = useRef<string | null>(null);
  const lastRepeatSeekTimeRef = useRef<number>(0);

  useEffect(() => {
    if (initialOpenReciters) {
      setReadingMode('audio');
      setHudOpen(true);
      setActiveSheet('reciters');
    }
  }, [initialOpenReciters]);

  // Ensure SurahNames calligraphic font readiness is tracked cleanly
  useEffect(() => {
    if (surahNamesReady) return;
    let mounted = true;
    void ensureSurahNamesFontLoaded().then((ok) => {
      if (mounted && ok) setSurahNamesReady(true);
    });
    return () => {
      mounted = false;
    };
  }, [surahNamesReady]);

  // Load core offline datasets + pre-bundled QPC V2 pages 1 & 2 + deduplicated catalog & info
  useEffect(() => {
    let mounted = true;

    if (cachedQuranBundle) {
      if (initialSurah || initialAyah) {
        const targetSurahNum = initialSurah || activeSurahNum || 1;
        const targetAyahNum = initialAyah || 1;
        const targetSurah = cachedQuranBundle.surahs.find((s) => s.number === targetSurahNum);
        const targetAyah =
          targetSurah?.ayahs.find((a) => a.n === targetAyahNum) || targetSurah?.ayahs[0];
        if (targetAyah?.p) {
          setActivePage(targetAyah.p);
        }
      }
      void listCachedSurahKeys().then((cached) => {
        if (mounted) setCachedKeys(new Set(cached));
      });
      return () => {
        mounted = false;
      };
    }

    Promise.all([
      fetch('/data/quran.json').then((r) => r.json()),
      fetch('/data/quran-en.json').then((r) => r.json()),
      fetch('/data/reciters.json').then((r) => r.json()),
      fetch('/data/albitaqat.json')
        .then((r) => r.json())
        .catch(() => []),
      fetch('/data/qpc-v2-pages-init.json')
        .then((r) => r.json())
        .catch(() => ({})),
      fetch('/data/quran-catalog.json')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/data/quran-info.json')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      listCachedSurahKeys(),
      ensureSurahNamesFontLoaded(),
    ])
      .then(async ([qData, enMap, rList, cardsList, qpcInit, catalogData, infoData, cached, namesOk]) => {
        if (!mounted) return;
        const loadedSurahs: QuranSurah[] = qData.surahs || [];
        const bundle: CachedQuranBundle = {
          surahs: loadedSurahs,
          translationsEn: enMap || {},
          baseReciters: rList || [],
          albitaqatList: Array.isArray(cardsList) ? cardsList : [],
          quranCatalog: catalogData && typeof catalogData === 'object' ? (catalogData as QuranCatalogData) : null,
          quranInfo: infoData && typeof infoData === 'object' ? (infoData as QuranInfoData) : null,
        };
        cachedQuranBundle = bundle;

        if (qpcInit && typeof qpcInit === 'object') {
          for (const [k, v] of Object.entries(qpcInit)) {
            if (Array.isArray(v)) cachedQpcPagesMap[Number(k)] = v as QpcVerse[];
          }
          setQpcPagesCache({...cachedQpcPagesMap});
        }

        const restored = loadLastMushafPos();
        let initialLeafPage = 1;
        if (initialSurah || initialAyah) {
          const targetSurahNum = initialSurah || settings.khatmahBookmark?.surah || 1;
          const targetAyahNum = initialAyah || settings.khatmahBookmark?.ayah || 1;
          const targetSurah = loadedSurahs.find((s) => s.number === targetSurahNum);
          const targetAyah =
            targetSurah?.ayahs.find((a) => a.n === targetAyahNum) || targetSurah?.ayahs[0];
          initialLeafPage = targetAyah?.p || 1;
        } else if (restored.page && restored.page >= 1 && restored.page <= 604) {
          initialLeafPage = restored.page;
        } else if (settings.khatmahBookmark) {
          const targetSurah = loadedSurahs.find((s) => s.number === settings.khatmahBookmark!.surah);
          const targetAyah =
            targetSurah?.ayahs.find((a) => a.n === settings.khatmahBookmark!.ayah) ||
            targetSurah?.ayahs[0];
          initialLeafPage = targetAyah?.p || 1;
        }

        // Pre-warm opening/local QPC V2 fonts BEFORE showing the Mushaf so Frame 1 renders cleanly
        const preloadFonts = Array.from(new Set([initialLeafPage, 1, 2])).filter((p) => p <= 2);
        const fontResults = await Promise.all(
          preloadFonts.map(async (pNum) => ({pNum, ok: await loadQpcPageFont(pNum)}))
        );
        if (!mounted) return;

        setSurahs(bundle.surahs);
        setTranslationsEn(bundle.translationsEn);
        setBaseReciters(bundle.baseReciters);
        setAlbitaqatList(bundle.albitaqatList);
        if (bundle.quranCatalog) setQuranCatalog(bundle.quranCatalog);
        if (bundle.quranInfo) setQuranInfo(bundle.quranInfo);
        setActivePage(initialLeafPage);
        setCachedKeys(new Set(cached));
        if (namesOk) setSurahNamesReady(true);

        setQpcFontReady((prev) => {
          const next = {...prev};
          for (const fr of fontResults) {
            if (fr.ok) next[fr.pNum] = true;
          }
          return next;
        });
        setQpcFontFailed((prev) => {
          const next = {...prev};
          for (const fr of fontResults) {
            if (!fr.ok) next[fr.pNum] = true;
          }
          return next;
        });
        setLoadingQuran(false);
      })
      .catch(() => {
        if (mounted) setLoadingQuran(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external initialSurah / initialAyah jumps ONCE per navigation intent
  // so flipping across Surahs (e.g. Al-Fatihah -> Al-Baqarah -> Al-Imran) never snaps back
  useEffect(() => {
    if (!initialSurah || !surahs.length) return;
    const key = `${initialSurah}:${initialAyah ?? ''}`;
    if (lastAppliedInitialKeyRef.current === key) return;
    lastAppliedInitialKeyRef.current = key;
    setActiveSurahNum(initialSurah);
    setSelectedAyah(initialAyah);
    const s = surahs.find((item) => item.number === initialSurah);
    const a = s?.ayahs.find((ay) => ay.n === (initialAyah || 1)) || s?.ayahs[0];
    if (a?.p) setActivePage(a.p);
  }, [initialSurah, initialAyah, surahs]);

  const reciters = useMemo(
    () => [...customReciters, ...baseReciters],
    [customReciters, baseReciters]
  );

  const totalMoshafsCount = useMemo(
    () => reciters.reduce((sum, r) => sum + (r.moshaf?.length || 0), 0),
    [reciters]
  );

  const selectedReciter = useMemo(() => {
    return reciters.find((r) => r.id === settings.selectedReciterId) || reciters[0] || null;
  }, [reciters, settings.selectedReciterId]);

  const selectedMoshaf = useMemo(
    () => getPreferredMoshaf(selectedReciter, settings.selectedMoshafId),
    [selectedReciter, settings.selectedMoshafId]
  );

  const pageMeta = useMemo(() => getPageMetaSummary(surahs, activePage), [surahs, activePage]);

  const pageSegments = useMemo(
    () => getSegmentsForMushafPage(surahs, activePage),
    [surahs, activePage]
  );

  const activeSurah = useMemo(() => {
    if (viewMode === 'book' && pageMeta.primarySurah) {
      return (
        surahs.find(
          (s) =>
            s.number === activeSurahNum &&
            pageSegments.some((seg) => seg.surah.number === s.number)
        ) || pageMeta.primarySurah
      );
    }
    return surahs.find((s) => s.number === activeSurahNum) || surahs[0] || null;
  }, [surahs, activeSurahNum, viewMode, pageMeta.primarySurah, pageSegments]);

  // Automatic Book Layout based strictly on Surah length (wide landscape desktop/TV ONLY).
  // On phones, portrait tablets (768x1024, 1024x1366), and square screens (800x800),
  // ALWAYS display ONE single Mushaf page at a time with physical 3D flipping!
  const autoBookMode = useMemo(() => getAutoMushafBookMode(activeSurah), [activeSurah]);
  const effectiveLayoutMode: 'mushaf' | 'mushaf_spread' | 'surah' =
    viewMode === 'translation' ? 'surah' : allowSpread ? autoBookMode : 'mushaf';

  const visiblePages = useMemo(() => {
    if (effectiveLayoutMode === 'mushaf_spread') {
      const spread = getSpreadPagePair(activePage);
      return spread.leftPage ? [spread.rightPage, spread.leftPage] : [spread.rightPage];
    }
    return [activePage];
  }, [effectiveLayoutMode, activePage]);

  const visibleSurahNumbers = useMemo(() => {
    const nums = new Set<number>();
    if (activeSurah) nums.add(activeSurah.number);
    for (const p of visiblePages) {
      for (const seg of getSegmentsForMushafPage(surahs, p)) {
        nums.add(seg.surah.number);
      }
    }
    return Array.from(nums);
  }, [activeSurah, visiblePages, surahs]);

  const activeBitaqah = useMemo(() => {
    if (!activeSurah) return null;
    return albitaqatList.find((b) => b.number === activeSurah.number) || null;
  }, [albitaqatList, activeSurah]);

  const juzSchedule = useMemo(
    () => buildJuzHizbSchedule(surahs, quranInfo),
    [surahs, quranInfo]
  );

  const surahMushafPages = useMemo(() => {
    if (!activeSurah) return [];
    return groupAyahsByMushafPage(activeSurah.ayahs);
  }, [activeSurah]);

  const activeEdition: QuranEditionItem | null = useMemo(() => {
    const list = quranCatalog?.editions || [];
    const targetId = settings.selectedEditionId || 'local-en-sahih';
    return list.find((e) => e.id === targetId) || list[0] || null;
  }, [quranCatalog, settings.selectedEditionId]);

  const activeTranslitEdition: QuranEditionItem | null = useMemo(() => {
    const list = quranCatalog?.editions || [];
    if (!settings.selectedTranslitId) return null;
    return list.find((e) => e.id === settings.selectedTranslitId) || null;
  }, [quranCatalog, settings.selectedTranslitId]);

  const activeScript: QuranScriptItem | null = useMemo(() => {
    const list = quranCatalog?.scripts || [];
    const targetId = settings.selectedScriptId || 'local-uthmani';
    return list.find((s) => s.id === targetId) || list[0] || null;
  }, [quranCatalog, settings.selectedScriptId]);

  const activeFontItem: QuranFontItem | null = useMemo(() => {
    const list = quranCatalog?.fonts || [];
    if (!settings.selectedFontId) return null;
    return list.find((f) => f.id === settings.selectedFontId) || null;
  }, [quranCatalog, settings.selectedFontId]);

  const activeAyahReciter: AyahReciterItem | null = useMemo(() => {
    const list = quranCatalog?.ayahReciters || [];
    const targetId = settings.selectedAyahReciterId || 'Alafasy_128kbps';
    return list.find((r) => r.id === targetId) || list[0] || null;
  }, [quranCatalog, settings.selectedAyahReciterId]);

  // Load QPC V2 font + 15-line layout for visible pages and prefetch adjacent spreads
  useEffect(() => {
    const useQpc =
      effectiveLayoutMode !== 'surah' &&
      fontStyle === 'qpc_v2' &&
      (!activeScript || activeScript.source === 'local') &&
      !activeFontItem;

    if (loadingQuran || !useQpc) {
      setLoadingPageLayout(false);
      return;
    }
    let cancelled = false;

    const firstVisible = visiblePages[0] || activePage;
    const lastVisible = visiblePages[visiblePages.length - 1] || activePage;
    const prefetchPages = [
      Math.max(1, firstVisible - 2),
      Math.max(1, firstVisible - 1),
      Math.min(604, lastVisible + 1),
      Math.min(604, lastVisible + 2),
    ];
    const allPagesToLoad = Array.from(new Set([...visiblePages, ...prefetchPages]));

    const missingPrimary = visiblePages.some(
      (p) =>
        (!cachedQpcPagesMap[p] && !cachedQpcDataFailed.has(p)) ||
        (!isQpcFontLoaded(p) && !hasQpcFontFailed(p))
    );
    setLoadingPageLayout(missingPrimary);

    Promise.all(
      allPagesToLoad.map(async (pNum) => {
        void loadQpcPageFont(pNum).then((ok) => {
          if (!cancelled) {
            if (ok) {
              setQpcFontReady((prev) => (prev[pNum] ? prev : {...prev, [pNum]: true}));
            } else {
              setQpcFontFailed((prev) => (prev[pNum] ? prev : {...prev, [pNum]: true}));
            }
          }
        });
        if (!cachedQpcPagesMap[pNum] && !cachedQpcDataFailed.has(pNum)) {
          try {
            const res = await fetch(
              `https://api.quran.com/api/v4/verses/by_page/${pNum}?words=true&word_fields=line_number,code_v2,text_uthmani,page_number`
            );
            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data?.verses)) {
                cachedQpcPagesMap[pNum] = data.verses as QpcVerse[];
                if (!cancelled) {
                  setQpcPagesCache((prev) => ({...prev, [pNum]: cachedQpcPagesMap[pNum]}));
                }
              } else {
                cachedQpcDataFailed.add(pNum);
                if (!cancelled) {
                  setQpcDataFailed((prev) => (prev[pNum] ? prev : {...prev, [pNum]: true}));
                }
              }
            } else {
              cachedQpcDataFailed.add(pNum);
              if (!cancelled) {
                setQpcDataFailed((prev) => (prev[pNum] ? prev : {...prev, [pNum]: true}));
              }
            }
          } catch {
            cachedQpcDataFailed.add(pNum);
            if (!cancelled) {
              setQpcDataFailed((prev) => (prev[pNum] ? prev : {...prev, [pNum]: true}));
            }
          }
        }
      })
    ).finally(() => {
      if (!cancelled) setLoadingPageLayout(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activePage,
    visiblePages,
    effectiveLayoutMode,
    fontStyle,
    activeScript,
    activeFontItem,
    loadingQuran,
    qpcPagesCache,
  ]);

  // Fetch alternate Riwayah / Quran Script text for ALL visible Surahs on active page(s)
  useEffect(() => {
    if (!activeScript || activeScript.source === 'local' || visibleSurahNumbers.length === 0) {
      setLoadingScript(false);
      return;
    }
    const missingSurahs = visibleSurahNumbers.filter(
      (sNum) => !scriptVersesByKey[`${activeScript.id}:${sNum}`]
    );
    if (missingSurahs.length === 0) {
      setLoadingScript(false);
      return;
    }

    let cancelled = false;
    setLoadingScript(true);
    Promise.all(
      missingSurahs.map(async (sNum) => {
        try {
          const map = await fetchChapterScriptMap(activeScript, sNum);
          return {sNum, map};
        } catch {
          return {sNum, map: null};
        }
      })
    )
      .then((results) => {
        if (cancelled) return;
        setScriptVersesByKey((prev) => {
          const next = {...prev};
          for (const r of results) {
            if (r.map) next[`${activeScript.id}:${r.sNum}`] = r.map;
          }
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingScript(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeScript, visibleSurahNumbers, scriptVersesByKey]);

  // Fetch chapter edition translation/tafseer on-demand when viewing Tafseer or Translation mode
  useEffect(() => {
    const shouldFetchEdition =
      activeSheet === 'tafseer' || viewMode === 'translation' || activeSheet === 'more';
    if (!shouldFetchEdition || visibleSurahNumbers.length === 0) return;

    const editionsToLoad: QuranEditionItem[] = [];
    if (activeEdition && activeEdition.source !== 'local') editionsToLoad.push(activeEdition);
    if (activeTranslitEdition && activeTranslitEdition.source !== 'local') {
      editionsToLoad.push(activeTranslitEdition);
    }
    if (activeSheet === 'more' && moreTab === 'tafseer_muyassar' && quranCatalog) {
      const arEd = quranCatalog.editions.find((e) => e.id === arabicTafseerId);
      if (arEd) editionsToLoad.push(arEd);
    }

    const tasks: {ed: QuranEditionItem; sNum: number}[] = [];
    for (const ed of editionsToLoad) {
      for (const sNum of visibleSurahNumbers) {
        const key = `${ed.id}:${sNum}`;
        if (!editionVersesByKey[key]) {
          tasks.push({ed, sNum});
        }
      }
    }

    if (tasks.length === 0) {
      setLoadingEdition(false);
      return;
    }

    let cancelled = false;
    setLoadingEdition(true);
    setEditionError(null);
    Promise.all(
      tasks.map(async ({ed, sNum}) => {
        try {
          const map = await fetchChapterEditionMap(ed, sNum);
          return {key: `${ed.id}:${sNum}`, map, failed: false};
        } catch {
          return {key: `${ed.id}:${sNum}`, map: null, failed: true};
        }
      })
    )
      .then((results) => {
        if (cancelled) return;
        let anyFail = false;
        setEditionVersesByKey((prev) => {
          const next = {...prev};
          for (const r of results) {
            if (r.map) next[r.key] = r.map;
            if (r.failed) anyFail = true;
          }
          return next;
        });
        if (anyFail) {
          setEditionError(
            isAr
              ? 'تعذر تحميل هذه الترجمة أو التفسير حالياً.'
              : 'Could not load this edition right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEdition(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSheet,
    viewMode,
    moreTab,
    arabicTafseerId,
    activeEdition,
    activeTranslitEdition,
    quranCatalog,
    visibleSurahNumbers,
    editionVersesByKey,
    isAr,
  ]);

  // Load curated WOFF2 Quran font dynamically when selected
  useEffect(() => {
    if (!activeFontItem) {
      setLoadedFontFamily(null);
      return;
    }
    let cancelled = false;
    ensureQuranFontLoaded(activeFontItem)
      .then((family) => {
        if (!cancelled) setLoadedFontFamily(family);
      })
      .catch(() => {
        if (!cancelled) setLoadedFontFamily(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFontItem]);

  // Audio track identification & live synchronization
  const loadedAudioMeta = useMemo(() => {
    if (!activeAudioTrackId || !activeAudioTrackId.startsWith('quran-')) return null;
    const parts = activeAudioTrackId.split('-');
    if (parts.length < 3) return null;
    const surahNumber = Number(parts[parts.length - 1]);
    const reciterId = Number(parts.slice(1, -1).join('-'));
    if (!Number.isFinite(surahNumber) || !Number.isFinite(reciterId)) return null;
    return {reciterId, surahNumber};
  }, [activeAudioTrackId]);

  const loadedAudioSurah = useMemo(() => {
    if (!loadedAudioMeta) return activeSurah;
    return surahs.find((s) => s.number === loadedAudioMeta.surahNumber) || activeSurah;
  }, [loadedAudioMeta, surahs, activeSurah]);

  const isCurrentSurahAudioLoaded = Boolean(
    activeSurah &&
      selectedReciter &&
      loadedAudioMeta &&
      loadedAudioMeta.reciterId === selectedReciter.id &&
      loadedAudioMeta.surahNumber === activeSurah.number
  );

  const isAnyPlayingSelectedReciter = Boolean(
    selectedReciter && loadedAudioMeta && loadedAudioMeta.reciterId === selectedReciter.id
  );

  const targetSyncSurah = loadedAudioSurah || activeSurah;
  const targetMoshafId = selectedMoshaf?.id || selectedReciter?.moshaf[0]?.id || 0;
  const isLoadedOfflineBlob = Boolean(activeAudioSrc && activeAudioSrc.startsWith('blob:'));
  const timelineStateKey =
    selectedReciter && targetSyncSurah
      ? `${selectedReciter.id}:${targetMoshafId}:${targetSyncSurah.number}:${
          isLoadedOfflineBlob ? 'offline' : 'live'
        }`
      : '';

  useEffect(() => {
    if (!selectedReciter || !targetSyncSurah || readingMode !== 'audio') return;
    if (syncTimelinesByKey[timelineStateKey]) return;

    let cancelled = false;
    setLoadingTimeline(true);
    void fetchSurahSyncTimeline({
      reciterId: selectedReciter.id,
      moshaf: selectedMoshaf,
      surah: targetSyncSurah,
      preferOfflineMp3Url: isLoadedOfflineBlob ? activeAudioSrc : undefined,
    })
      .then((tl) => {
        if (!cancelled && tl) {
          setSyncTimelinesByKey((prev) => ({...prev, [timelineStateKey]: tl}));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTimeline(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedReciter,
    selectedMoshaf,
    targetSyncSurah,
    readingMode,
    timelineStateKey,
    syncTimelinesByKey,
    isLoadedOfflineBlob,
    activeAudioSrc,
  ]);

  const activeTimeline: SurahSyncTimeline | null = useMemo(() => {
    if (!selectedReciter || !targetSyncSurah) return null;
    const verified = syncTimelinesByKey[timelineStateKey];
    if (verified) return verified;
    if (audioDuration > 0 && isAnyPlayingSelectedReciter) {
      const url = getMp3QuranSurahUrl(selectedMoshaf, targetSyncSurah.number);
      return buildEstimatedSurahTimeline(
        selectedReciter.id,
        targetMoshafId,
        targetSyncSurah,
        url,
        audioDuration
      );
    }
    return null;
  }, [
    selectedReciter,
    selectedMoshaf,
    targetMoshafId,
    targetSyncSurah,
    timelineStateKey,
    syncTimelinesByKey,
    audioDuration,
    isAnyPlayingSelectedReciter,
  ]);

  const syncModeBadgeLabel = useMemo(() => {
    if (activeTimeline?.hasWordTiming) {
      return isAr ? 'تتبع كلمة بكلمة (موثق)' : 'Word-by-Word Verified';
    }
    if (
      activeTimeline?.source === 'mp3quran-verses' ||
      activeTimeline?.source === 'qurancom-verses'
    ) {
      return isAr ? 'تتبع آية بآية (موثق)' : 'Verse-by-Verse Verified';
    }
    if (selectedReciter && selectedMoshaf) {
      const qcom = getQcomMapping(selectedReciter.id, selectedMoshaf.id);
      if (qcom?.hasWordSegments) {
        return isAr ? 'تتبع كلمة بكلمة (موثق)' : 'Word-by-Word Verified';
      }
    }
    return isAr ? 'تتبع الآيات الصوتي' : 'Verse Audio Sync';
  }, [activeTimeline, selectedReciter, selectedMoshaf, isAr]);

  const liveSyncPosition = useMemo(() => {
    if (!isAnyPlayingSelectedReciter || readingMode !== 'audio') return null;
    const ms = Math.max(0, audioCurrentTime * 1000);
    const pos = findActiveSyncPosition(activeTimeline, ms);
    if (pos) return pos;
    if (targetSyncSurah?.ayahs[0] && audioCurrentTime <= 0.5) {
      return {
        verseKey: `${targetSyncSurah.number}:${targetSyncSurah.ayahs[0].n}`,
        ayahNumber: targetSyncSurah.ayahs[0].n,
        startMs: 0,
        endMs: 0,
      };
    }
    return null;
  }, [isAnyPlayingSelectedReciter, readingMode, activeTimeline, audioCurrentTime, targetSyncSurah]);

  const liveTrackedSurahNum = loadedAudioMeta?.surahNumber;
  const liveTrackedAyah = liveSyncPosition?.ayahNumber;
  const liveTrackedWordPos = liveSyncPosition?.activeWordPosition;

  useEffect(() => {
    if (!isAnyPlayingSelectedReciter || !onUpdateQuranContext) return;
    onUpdateQuranContext({
      activeAyahNumber: liveTrackedAyah,
      activeWordPosition: liveTrackedWordPos,
      syncModeLabel: syncModeBadgeLabel,
    });
  }, [
    isAnyPlayingSelectedReciter,
    liveTrackedAyah,
    liveTrackedWordPos,
    syncModeBadgeLabel,
    onUpdateQuranContext,
  ]);

  useEffect(() => {
    if (!isAudioPlaying || !isAnyPlayingSelectedReciter || !activeTimeline || !onSeekAudio) {
      return;
    }
    if (repeatMode !== 'verse' && repeatMode !== 'range') return;

    const nowMs = Date.now();
    if (nowMs - lastRepeatSeekTimeRef.current < 300) return;

    const targetAyahForSingle = selectedAyah || liveTrackedAyah || 1;
    const res = evaluateRepeatStep({
      mode: repeatMode,
      timeline: activeTimeline,
      currentTimeMs: audioCurrentTime * 1000,
      targetAyahNumber: targetAyahForSingle,
      rangeStartAyah: repeatRangeStart,
      rangeEndAyah: repeatRangeEnd,
    });
    if (res.action === 'seek' && res.seekToSec !== undefined) {
      lastRepeatSeekTimeRef.current = nowMs;
      onSeekAudio(res.seekToSec);
    }
  }, [
    isAudioPlaying,
    isAnyPlayingSelectedReciter,
    activeTimeline,
    repeatMode,
    audioCurrentTime,
    selectedAyah,
    liveTrackedAyah,
    repeatRangeStart,
    repeatRangeEnd,
    onSeekAudio,
  ]);

  useEffect(() => {
    if (isAnyPlayingSelectedReciter && onSetAudioLoop) {
      onSetAudioLoop(repeatMode === 'surah');
    }
  }, [repeatMode, isAnyPlayingSelectedReciter, onSetAudioLoop]);

  // Auto-turn Mushaf page / spread & auto-scroll on genuine verse transitions
  useEffect(() => {
    if (!liveTrackedAyah || !liveTrackedSurahNum || !isAudioPlaying) {
      if (!isAudioPlaying) lastAutoTrackedKeyRef.current = null;
      return;
    }
    const verseKey = `${liveTrackedSurahNum}:${liveTrackedAyah}`;
    if (lastAutoTrackedKeyRef.current === verseKey) return;
    lastAutoTrackedKeyRef.current = verseKey;

    const recitingSurah = surahs.find((s) => s.number === liveTrackedSurahNum);
    const ay = recitingSurah?.ayahs.find((a) => a.n === liveTrackedAyah);

    if (recitingSurah && recitingSurah.number !== activeSurahNum) {
      setActiveSurahNum(recitingSurah.number);
    }

    if (
      effectiveLayoutMode !== 'surah' &&
      ay?.p &&
      !isPageVisibleInLayout(ay.p, activePage, effectiveLayoutMode)
    ) {
      setActivePage(ay.p);
    }

    window.requestAnimationFrame(() => {
      const node =
        ayahElRefs.current[verseKey] || ayahElRefs.current[`surah:${liveTrackedAyah}`];
      if (!node || typeof node.getBoundingClientRect !== 'function') return;
      const rect = node.getBoundingClientRect();
      if (rect.top < 80 || rect.bottom > window.innerHeight - 130) {
        node.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      }
    });
  }, [
    liveTrackedAyah,
    liveTrackedSurahNum,
    isAudioPlaying,
    surahs,
    effectiveLayoutMode,
    activePage,
    activeSurahNum,
  ]);

  useEffect(() => {
    if (!selectedAyah || viewMode !== 'translation') return;
    const timer = window.setTimeout(() => {
      const node = ayahElRefs.current[`surah:${selectedAyah}`];
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({block: 'center', behavior: 'smooth'});
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [activeSurahNum, selectedAyah, viewMode]);

  const getSurahAudioUrl = useCallback(
    (
      reciter: ReciterItem,
      surahNum: number,
      moshafOverride?: ReciterMoshaf | null
    ): string => {
      const moshaf = moshafOverride || getPreferredMoshaf(reciter, settings.selectedMoshafId);
      return getMp3QuranSurahUrl(moshaf, surahNum);
    },
    [settings.selectedMoshafId]
  );

  const playSurahAtAyah = useCallback(
    async (
      surah: QuranSurah,
      ayahNumber = 1,
      reciterOverride?: ReciterItem | null,
      moshafOverride?: ReciterMoshaf | null
    ) => {
      const rec = reciterOverride || selectedReciter;
      if (!rec) return;
      const moshaf = moshafOverride || getPreferredMoshaf(rec, settings.selectedMoshafId);
      const moshafId = moshaf?.id || 0;

      setReadingMode('audio');
      setActiveSurahNum(surah.number);
      setSelectedAyah(ayahNumber);

      const ayahObj = surah.ayahs.find((a) => a.n === ayahNumber);
      if (ayahObj?.p && !isPageVisibleInLayout(ayahObj.p, activePage, effectiveLayoutMode)) {
        setActivePage(ayahObj.p);
      }

      const cachedBlob = await getQuranSurahBlob(rec.id, moshafId, surah.number);
      const blobUrl = cachedBlob ? URL.createObjectURL(cachedBlob) : undefined;
      const cacheKey = `${rec.id}:${moshafId}:${surah.number}:${blobUrl ? 'offline' : 'live'}`;

      let tl: SurahSyncTimeline | null | undefined = syncTimelinesByKey[cacheKey];

      const isAlreadySameTrack =
        loadedAudioMeta?.reciterId === rec.id && loadedAudioMeta?.surahNumber === surah.number;
      if (isAlreadySameTrack && tl && onSeekAudio) {
        const jumpSec = getVerseStartSeconds(tl, ayahNumber);
        if (jumpSec !== undefined) {
          onSeekAudio(jumpSec);
          if (!isAudioPlaying) onToggleGlobalAudio?.();
          return;
        }
      }

      if (!tl) {
        setLoadingTimeline(true);
        tl = await fetchSurahSyncTimeline({
          reciterId: rec.id,
          moshaf,
          surah,
          preferOfflineMp3Url: blobUrl,
        }).finally(() => setLoadingTimeline(false));
        if (tl) {
          const resolvedTl = tl;
          setSyncTimelinesByKey((prev) => ({...prev, [cacheKey]: resolvedTl}));
        }
      }

      const resolvedUrl =
        blobUrl || tl?.audioUrl || getSurahAudioUrl(rec, surah.number, moshaf);

      let startAtSec = getVerseStartSeconds(tl, ayahNumber);
      if (startAtSec === undefined && ayahNumber > 1 && isAlreadySameTrack && audioDuration > 0) {
        const est = buildEstimatedSurahTimeline(
          rec.id,
          moshafId,
          surah,
          resolvedUrl,
          audioDuration
        );
        startAtSec = getVerseStartSeconds(est, ayahNumber);
      }

      const modeLabel = tl?.hasWordTiming
        ? isAr
          ? 'تتبع كلمة بكلمة (موثق)'
          : 'Word-by-Word Verified'
        : tl
        ? isAr
          ? 'تتبع آية بآية (موثق)'
          : 'Verse-by-Verse Verified'
        : isAr
        ? 'تتبع الآيات الصوتي'
        : 'Verse Audio Sync';

      onPlaySurahAudio({
        reciter: rec,
        surah,
        blobUrl,
        remoteUrl: resolvedUrl,
        isOfflineCached: Boolean(cachedBlob),
        startAtSec,
        loop: repeatMode === 'surah',
        activeAyahNumber: ayahNumber,
        syncModeLabel: modeLabel,
      });
    },
    [
      selectedReciter,
      settings.selectedMoshafId,
      isAr,
      activePage,
      effectiveLayoutMode,
      syncTimelinesByKey,
      loadedAudioMeta,
      onSeekAudio,
      isAudioPlaying,
      onToggleGlobalAudio,
      audioDuration,
      getSurahAudioUrl,
      repeatMode,
      onPlaySurahAudio,
    ]
  );

  const handleSelectReciterPreservingVerse = useCallback(
    (reciter: ReciterItem, moshafOverride?: ReciterMoshaf) => {
      const targetMoshaf = moshafOverride || getPreferredMoshaf(reciter) || undefined;
      onUpdateSettings({
        selectedReciterId: reciter.id,
        selectedMoshafId: targetMoshaf?.id,
      });

      const currentSurahObj = loadedAudioSurah || activeSurah;
      const preserveAyah = liveTrackedAyah || selectedAyah || 1;
      if (loadedAudioMeta && currentSurahObj && readingMode === 'audio') {
        void playSurahAtAyah(currentSurahObj, preserveAyah, reciter, targetMoshaf);
      }
    },
    [
      onUpdateSettings,
      loadedAudioSurah,
      activeSurah,
      liveTrackedAyah,
      selectedAyah,
      loadedAudioMeta,
      readingMode,
      playSurahAtAyah,
    ]
  );

  const handleStepVerse = useCallback(
    (delta: 1 | -1) => {
      const currentSurahObj = loadedAudioSurah || activeSurah;
      if (!currentSurahObj) return;
      const curAyah = liveTrackedAyah || selectedAyah || 1;
      const nextAyah = getAdjacentAyahNumber(currentSurahObj, curAyah, delta);
      if (nextAyah && nextAyah !== curAyah) {
        void playSurahAtAyah(currentSurahObj, nextAyah);
      } else if (delta === 1 && currentSurahObj.number < 114) {
        const nextSurah = surahs.find((s) => s.number === currentSurahObj.number + 1);
        if (nextSurah) void playSurahAtAyah(nextSurah, 1);
      } else if (delta === -1 && currentSurahObj.number > 1) {
        const prevSurah = surahs.find((s) => s.number === currentSurahObj.number - 1);
        if (prevSurah) {
          void playSurahAtAyah(prevSurah, prevSurah.ayahs[prevSurah.ayahs.length - 1]?.n || 1);
        }
      }
    },
    [loadedAudioSurah, activeSurah, liveTrackedAyah, selectedAyah, playSurahAtAyah, surahs]
  );

  const handleStepSurah = useCallback(
    (delta: 1 | -1) => {
      const currentSurahObj = loadedAudioSurah || activeSurah;
      if (!currentSurahObj) return;
      const nextNum = Math.max(1, Math.min(114, currentSurahObj.number + delta));
      if (nextNum === currentSurahObj.number) return;
      const target = surahs.find((s) => s.number === nextNum);
      if (!target) return;
      setActiveSurahNum(target.number);
      setSelectedAyah(1);
      if (target.ayahs[0]?.p) setActivePage(target.ayahs[0].p);
      if (readingMode === 'audio') {
        void playSurahAtAyah(target, 1);
      }
    },
    [loadedAudioSurah, activeSurah, surahs, readingMode, playSurahAtAyah]
  );

  const handleQuranTrackEnded = useCallback(() => {
    const currentSurahObj = loadedAudioSurah || activeSurah;
    if (!currentSurahObj) {
      onStopAudio?.();
      return;
    }
    if (repeatMode === 'surah') {
      void playSurahAtAyah(currentSurahObj, 1);
      return;
    }
    if (repeatMode === 'verse') {
      void playSurahAtAyah(currentSurahObj, selectedAyah || liveTrackedAyah || 1);
      return;
    }
    if (repeatMode === 'range') {
      void playSurahAtAyah(currentSurahObj, repeatRangeStart || 1);
      return;
    }
    if (settings.autoNextSurah && currentSurahObj.number < 114) {
      const nextSurah = surahs.find((s) => s.number === currentSurahObj.number + 1);
      if (nextSurah) {
        void playSurahAtAyah(nextSurah, 1);
        return;
      }
    }
    onStopAudio?.();
  }, [
    loadedAudioSurah,
    activeSurah,
    repeatMode,
    playSurahAtAyah,
    selectedAyah,
    liveTrackedAyah,
    repeatRangeStart,
    settings.autoNextSurah,
    surahs,
    onStopAudio,
  ]);

  useEffect(() => {
    onRegisterQuranHandlers?.({
      stepVerse: handleStepVerse,
      stepSurah: handleStepSurah,
      onEnded: handleQuranTrackEnded,
    });
  }, [onRegisterQuranHandlers, handleStepVerse, handleStepSurah, handleQuranTrackEnded]);

  const filteredEditions = useMemo(() => {
    const all = quranCatalog?.editions || [];
    const q = editionQuery.trim().toLowerCase();
    return all.filter((ed) => {
      if (editionFilter === 'tafseer' && ed.kind !== 'tafseer') return false;
      if (editionFilter === 'translit' && ed.kind !== 'transliteration') return false;
      if (
        ['bn', 'en', 'ur', 'id', 'ps'].includes(editionFilter) &&
        ed.code !== editionFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ed.language.toLowerCase().includes(q) ||
        ed.author.toLowerCase().includes(q) ||
        ed.code.toLowerCase().includes(q) ||
        ed.id.toLowerCase().includes(q)
      );
    });
  }, [quranCatalog, editionFilter, editionQuery]);

  const filteredAyahReciters = useMemo(() => {
    const all = quranCatalog?.ayahReciters || [];
    const q = ayahReciterQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (r) => r.nameEn.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)
    );
  }, [quranCatalog, ayahReciterQuery]);

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        String(s.number) === q
    );
  }, [surahs, surahQuery]);

  const filteredReciters = useMemo(() => {
    const q = reciterQuery.trim().toLowerCase();
    return reciters.filter((r) => {
      if (
        reciterSyncFilter === 'word_sync' &&
        !r.moshaf.some((m) => getQcomMapping(r.id, m.id)?.hasWordSegments)
      ) {
        return false;
      }
      if (!q) return true;
      return r.nameAr.includes(q) || r.nameEn.toLowerCase().includes(q);
    });
  }, [reciters, reciterQuery, reciterSyncFilter]);

  const globalAyahMatches = useMemo(() => {
    const q = ayahSearchQuery.trim();
    if (q.length < 2) return [];
    const matches: {surah: number; surahName: string; ayah: number; page: number; text: string}[] =
      [];
    for (const s of surahs) {
      for (const a of s.ayahs) {
        const plain = a.t.replace(/[\u064B-\u065F\u0670]/g, '');
        if (plain.includes(q) || a.t.includes(q)) {
          matches.push({surah: s.number, surahName: s.name, ayah: a.n, page: a.p, text: a.t});
          if (matches.length >= 25) return matches;
        }
      }
    }
    return matches;
  }, [surahs, ayahSearchQuery]);

  const handleAddCustomReciter = (e: React.FormEvent) => {
    e.preventDefault();
    const nameAr = customReciterNameAr.trim();
    const moshafName = customMoshafName.trim() || 'حفص عن عاصم - مرتل';
    const rawServer = customServerUrl.trim();

    if (!nameAr) {
      setCustomReciterError(isAr ? 'يرجى إدخال اسم القارئ.' : 'Please enter reciter name.');
      return;
    }

    let normalizedServer = rawServer;
    try {
      const parsed = new URL(rawServer);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
      normalizedServer = rawServer.endsWith('/') ? rawServer : `${rawServer}/`;
    } catch {
      setCustomReciterError(
        isAr
          ? 'يرجى إدخال رابط خادم صحيح يبدأ بـ https://'
          : 'Please enter a valid server URL starting with https://'
      );
      return;
    }

    const newId = -Date.now();
    const newReciter: ReciterItem = {
      id: newId,
      nameAr,
      nameEn: customReciterNameEn.trim() || nameAr,
      letter: nameAr[0] || 'ق',
      moshaf: [
        {
          id: newId,
          name: moshafName,
          server: normalizedServer,
          surah_total: 114,
          surah_list: FULL_SURAH_LIST,
        },
      ],
    };

    const next = [newReciter, ...customReciters];
    setCustomReciters(next);
    saveCustomReciters(next);
    onUpdateSettings({
      selectedReciterId: newReciter.id,
      selectedMoshafId: newReciter.moshaf[0].id,
    });
    setCustomReciterNameAr('');
    setCustomReciterNameEn('');
    setCustomMoshafName('حفص عن عاصم - مرتل');
    setCustomServerUrl('');
    setCustomReciterError(null);
    setShowAddReciter(false);
  };

  const handleDeleteCustomReciter = (id: number) => {
    const next = customReciters.filter((r) => r.id !== id);
    setCustomReciters(next);
    saveCustomReciters(next);
    if (settings.selectedReciterId === id && baseReciters[0]) {
      onUpdateSettings({
        selectedReciterId: baseReciters[0].id,
        selectedMoshafId: baseReciters[0].moshaf[0]?.id,
      });
    }
  };

  const handleSyncOnlineReciters = async () => {
    if (syncingReciters) return;
    setSyncingReciters(true);
    setReciterSyncNotice(null);
    try {
      const res = await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const apiList = Array.isArray(json?.reciters) ? json.reciters : [];
      if (apiList.length === 0) throw new Error('Empty');
      const existingById = new Map<number, ReciterItem>(baseReciters.map((r) => [r.id, r]));
      for (const item of apiList) {
        if (!item?.id || !Array.isArray(item.moshaf) || item.moshaf.length === 0) continue;
        const prev = existingById.get(item.id);
        existingById.set(item.id, {
          id: item.id,
          nameAr: String(item.name || prev?.nameAr || ''),
          nameEn: prev?.nameEn || String(item.name || ''),
          letter: String(item.letter || prev?.letter || ''),
          moshaf: item.moshaf.map((m: ReciterItem['moshaf'][number]) => ({
            id: m.id,
            name: m.name,
            server: m.server,
            surah_total: m.surah_total,
            surah_list: m.surah_list,
          })),
        });
      }
      const merged = Array.from(existingById.values());
      const moshafCount = merged.reduce((s, r) => s + r.moshaf.length, 0);
      setBaseReciters(merged);
      setReciterSyncNotice(
        isAr
          ? `تم تحديث القائمة: ${merged.length} قارئاً و${moshafCount} مصحفاً.`
          : `Updated: ${merged.length} reciters and ${moshafCount} Moshafs.`
      );
    } catch {
      setReciterSyncNotice(
        isAr
          ? 'تعمل المكتبة المدمجة بالكامل حالياً؛ تعذر التحديث من الخادم الخارجي.'
          : 'Offline directory active; could not reach remote server.'
      );
    } finally {
      setSyncingReciters(false);
    }
  };

  const handlePlaySurah = async (surah: QuranSurah, startAtSec?: number) => {
    if (!selectedReciter) return;
    if (startAtSec !== undefined) {
      setReadingMode('audio');
      const moshafId = selectedMoshaf?.id || selectedReciter.moshaf[0]?.id || 0;
      const cachedBlob = await getQuranSurahBlob(selectedReciter.id, moshafId, surah.number);
      const remoteUrl = getSurahAudioUrl(selectedReciter, surah.number, selectedMoshaf);
      const blobUrl = cachedBlob ? URL.createObjectURL(cachedBlob) : undefined;
      onPlaySurahAudio({
        reciter: selectedReciter,
        surah,
        blobUrl,
        remoteUrl,
        isOfflineCached: Boolean(cachedBlob),
        startAtSec,
        loop: repeatMode === 'surah',
      });
      return;
    }
    await playSurahAtAyah(surah, selectedAyah || 1);
  };

  const handleDownloadSurah = async (surah: QuranSurah) => {
    if (!selectedReciter) return;
    const moshafId = selectedMoshaf?.id || selectedReciter.moshaf[0]?.id || 0;
    const key = buildSurahAudioKey(selectedReciter.id, moshafId, surah.number);
    setDownloadingKey(key);
    setDownloadError(null);
    try {
      const url = getSurahAudioUrl(selectedReciter, surah.number, selectedMoshaf);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      await saveQuranSurahBlob(selectedReciter.id, moshafId, surah.number, blob);
      setCachedKeys((prev) => new Set(prev).add(key));
    } catch {
      setDownloadError(
        isAr
          ? 'تعذر تحميل ملف السورة حالياً. تحقق من الاتصال أو جرّب قارئاً آخر.'
          : 'Could not download Surah audio right now.'
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleBatchDownloadShortSurahs = async () => {
    if (!selectedReciter || batchProgress) return;
    const moshafId = selectedMoshaf?.id || selectedReciter.moshaf[0]?.id || 0;
    const targetSurahs = surahs.slice(0, 10);
    setBatchProgress({done: 0, total: targetSurahs.length});
    setDownloadError(null);
    let done = 0;
    for (const s of targetSurahs) {
      const key = buildSurahAudioKey(selectedReciter.id, moshafId, s.number);
      if (!cachedKeys.has(key)) {
        try {
          const res = await fetch(getSurahAudioUrl(selectedReciter, s.number, selectedMoshaf));
          if (res.ok) {
            const blob = await res.blob();
            await saveQuranSurahBlob(selectedReciter.id, moshafId, s.number, blob);
            setCachedKeys((prev) => new Set(prev).add(key));
          }
        } catch {
          // continue remaining
        }
      }
      done++;
      setBatchProgress({done, total: targetSurahs.length});
    }
    setBatchProgress(null);
  };

  const handleSwitchReadingMode = (next: 'audio' | 'silent') => {
    setReadingMode(next);
    if (next === 'silent') {
      onStopAudio?.();
    }
  };

  const jumpToSurah = (surah: QuranSurah, ayahNum?: number) => {
    setActiveSurahNum(surah.number);
    setSelectedAyah(ayahNum);
    const targetAyah = ayahNum
      ? surah.ayahs.find((a) => a.n === ayahNum)
      : surah.ayahs[0];
    setActivePage(targetAyah?.p || getFirstPageOfSurah(surah));
  };

  const jumpToPage = (pageNum: number) => {
    clearMobileFlipTimer();
    setMobileFlip(null);
    const clamped = Math.max(1, Math.min(604, Math.trunc(pageNum)));
    setActivePage(clamped);
    const target = findMushafPageTarget(surahs, clamped);
    if (target) {
      setActiveSurahNum(target.surah);
      setSelectedAyah(undefined);
    }
  };

  // Keyboard & TV-remote paging across all 604 connected pages (Arabic RTL order:
  // ArrowLeft advances forward to next page/spread; ArrowRight steps back).
  const jumpToPageRef = useRef(jumpToPage);
  jumpToPageRef.current = jumpToPage;
  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const layoutModeRef = useRef(effectiveLayoutMode);
  layoutModeRef.current = effectiveLayoutMode;
  const hudOpenRef = useRef(hudOpen);
  hudOpenRef.current = hudOpen;
  const activeSheetRef = useRef(activeSheet);
  activeSheetRef.current = activeSheet;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (activeSheetRef.current !== 'none') {
        if (e.key === 'Escape') {
          setActiveSheet('none');
        }
        return;
      }
      if (layoutModeRef.current === 'surah') return;

      const step = layoutModeRef.current === 'mushaf_spread' ? 2 : 1;
      const current = activePageRef.current;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (singlePageMode) {
          triggerMobileFlip('next');
        } else {
          jumpToPageRef.current(Math.min(604, current + step));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (singlePageMode) {
          triggerMobileFlip('prev');
        } else {
          jumpToPageRef.current(Math.max(1, current - step));
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToPageRef.current(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToPageRef.current(604);
      } else if (e.key === 'Escape' && hudOpenRef.current) {
        setHudOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [singlePageMode]);

  const renderCalligraphicSurahBanner = (
    surahNumber: number,
    fallbackName: string,
    isOpening = false
  ) => {
    const paddedId = String(surahNumber).padStart(3, '0');
    return (
      <div className={isOpening ? 'my-3 sm:my-4 text-center' : 'my-1.5 text-center'}>
        <div
          className={`mx-auto rounded-xl border border-[#D4AF37]/75 bg-gradient-to-r from-[#EFE7D4] via-[#FAF6EC] to-[#EFE7D4] dark:from-[#0D3B2E] dark:via-[#134E3D] dark:to-[#0D3B2E] flex items-center justify-center gap-3 ${
            isOpening ? 'max-w-lg py-3 px-6' : 'max-w-md py-1.5 px-4'
          }`}
        >
          {surahNamesReady ? (
            <span
              dir="rtl"
              className={`font-surah-names leading-normal text-[#0D3B2E] dark:text-[#E5C364] select-none ${
                isOpening ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
              }`}
              aria-label={fallbackName}
            >
              {paddedId}surah
            </span>
          ) : (
            <span
              dir="rtl"
              className={`font-quran leading-normal font-bold text-[#0D3B2E] dark:text-[#E5C364] select-none ${
                isOpening ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'
              }`}
            >
              {fallbackName}
            </span>
          )}
        </div>
      </div>
    );
  };

  const unicodeFontStack = loadedFontFamily
    ? `'${loadedFontFamily}', 'AmiriQuran', 'Amiri', serif`
    : `'AmiriQuran', 'Amiri', serif`;

  const saveCurrentBookmark = () => {
    if (!activeSurah) return;
    const firstLeafAyah = pageSegments[0]?.ayahs[0]?.n || 1;
    const targetAyah = selectedAyah || liveTrackedAyah || firstLeafAyah;
    onUpdateSettings({
      khatmahBookmark: {
        surah: activeSurah.number,
        ayah: targetAyah,
        updatedAt: new Date().toISOString(),
      },
    });
  };

  const jumpToSavedBookmark = () => {
    if (!settings.khatmahBookmark) return;
    const s = surahs.find((item) => item.number === settings.khatmahBookmark!.surah);
    if (s) jumpToSurah(s, settings.khatmahBookmark.ayah);
    setActiveSheet('none');
    setHudOpen(false);
  };

  if (loadingQuran) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center gap-3 bg-[#F4EFE3] dark:bg-[#071E17] islamic-lattice-bg p-6">
        <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin" />
        <p className="text-sm font-medium text-[#0D3B2E] dark:text-[#FBF8F1]">
          {isAr
            ? 'جارٍ تحميل المصحف الشريف كاملاً (١١٤ سورة)...'
            : 'Loading complete Holy Quran (114 Surahs)...'}
        </p>
        {onExitQuran && (
          <button
            type="button"
            onClick={onExitQuran}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] border border-[#D4AF37]/40 text-xs font-bold cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{isAr ? 'العودة إلى الرئيسية' : 'Back to Home'}</span>
          </button>
        )}
      </div>
    );
  }

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const commitMobileFlipPage = (targetPage: number) => {
    clearMobileFlipTimer();
    setActivePage(targetPage);
    const target = findMushafPageTarget(surahs, targetPage);
    if (target) {
      setActiveSurahNum(target.surah);
      setSelectedAyah(undefined);
    }
    setMobileFlip(null);
  };

  const triggerMobileFlip = (direction: 'next' | 'prev') => {
    const targetPage = direction === 'next' ? activePage + 1 : activePage - 1;
    if (targetPage < 1 || targetPage > 604) return;
    if (prefersReducedMotion) {
      commitMobileFlipPage(targetPage);
      return;
    }
    clearMobileFlipTimer();
    setMobileFlip({targetPage, direction, progress: 0.02, phase: 'dragging'});
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setMobileFlip((prev) =>
          prev && prev.targetPage === targetPage && prev.direction === direction
            ? {targetPage, direction, progress: 1, phase: 'completing'}
            : prev
        );
      });
    });
    flipTimerRef.current = window.setTimeout(() => {
      commitMobileFlipPage(targetPage);
    }, 330);
  };

  const handleMobileTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (mobileZoom > 1.01) {
      touchStartRef.current = null;
      return;
    }
    // If a previous flip animation is still mid-flight, finish it cleanly before starting a new drag
    if (mobileFlip && mobileFlip.phase === 'completing') {
      commitMobileFlipPage(mobileFlip.targetPage);
    } else if (mobileFlip && mobileFlip.phase === 'canceling') {
      clearMobileFlipTimer();
      setMobileFlip(null);
    }
    const t = e.touches[0];
    if (!t) return;
    const width = e.currentTarget.clientWidth || window.innerWidth || 360;
    const relX = t.clientX / width;
    // Edge thumbing (outer 28% on left or right) makes page flipping effortless like paper
    isEdgeDragRef.current = relX <= 0.28 || relX >= 0.72;
    didDragRef.current = false;
    touchStartRef.current = {x: t.clientX, y: t.clientY, time: Date.now(), width};
    touchLockedRef.current = 'none';
  };

  const handleMobileTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start || mobileZoom > 1.01) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (touchLockedRef.current === 'none') {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        touchLockedRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'horizontal' : 'vertical';
      }
    }

    if (touchLockedRef.current !== 'horizontal') return;
    didDragRef.current = true;

    // Arabic RTL Mushaf book physics:
    // Drag RIGHT (dx > 0, e.g. from left edge) -> turns current page over to reveal NEXT page (+1)
    // Drag LEFT  (dx < 0, e.g. from right edge) -> brings PREVIOUS page (-1) back over current page
    const direction: 'next' | 'prev' = dx >= 0 ? 'next' : 'prev';
    const targetPage = direction === 'next' ? activePage + 1 : activePage - 1;
    if (targetPage < 1 || targetPage > 604) {
      setMobileFlip(null);
      return;
    }

    const span = Math.max(200, start.width * 0.78);
    const rawProgress = Math.min(1, Math.max(0, Math.abs(dx) / span));
    setMobileFlip({
      targetPage,
      direction,
      progress: prefersReducedMotion ? 0 : rawProgress,
      phase: 'dragging',
    });
  };

  const handleMobileTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const lock = touchLockedRef.current;
    touchLockedRef.current = 'none';

    if (!start || lock !== 'horizontal' || mobileZoom > 1.01) {
      return;
    }

    const t = e.changedTouches[0];
    if (!t) {
      setMobileFlip(null);
      return;
    }

    const dx = t.clientX - start.x;
    const dt = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dx) / dt; // px/ms
    const direction: 'next' | 'prev' = dx >= 0 ? 'next' : 'prev';
    const targetPage = direction === 'next' ? activePage + 1 : activePage - 1;

    // Clear trailing click guard shortly after touch ends so regular taps continue working
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 80);

    if (targetPage < 1 || targetPage > 604) {
      setMobileFlip(null);
      return;
    }

    const minDistance = isEdgeDragRef.current ? 32 : 52;
    const isFlick = velocity > 0.32 && Math.abs(dx) > 22;
    const shouldTurn = Math.abs(dx) >= minDistance || isFlick;

    if (shouldTurn) {
      if (prefersReducedMotion) {
        commitMobileFlipPage(targetPage);
        return;
      }
      clearMobileFlipTimer();
      setMobileFlip({targetPage, direction, progress: 1, phase: 'completing'});
      flipTimerRef.current = window.setTimeout(() => {
        commitMobileFlipPage(targetPage);
      }, 280);
    } else {
      if (prefersReducedMotion) {
        setMobileFlip(null);
        return;
      }
      clearMobileFlipTimer();
      setMobileFlip((prev) =>
        prev ? {...prev, progress: 0, phase: 'canceling'} : null
      );
      flipTimerRef.current = window.setTimeout(() => {
        setMobileFlip(null);
      }, 220);
    }
  };

  const cycleMobileZoom = () => {
    clearMobileFlipTimer();
    setMobileFlip(null);
    setMobileZoom((z) => (z < 1.1 ? 1.25 : z < 1.4 ? 1.5 : z < 1.7 ? 1.85 : 1));
  };

  const handleMobileReadingTap = () => {
    if (didDragRef.current) return;
    onRevealMobileAudio?.();
    setHudOpen((v) => !v);
  };

  const renderMobileLeafContent = (leafPage: number, isInteractive: boolean) => {
    if (!activeSurah) return null;
    const leafSegments = getSegmentsForMushafPage(surahs, leafPage);
    const leafQpcVerses = qpcPagesCache[leafPage] || [];
    const wantsQpcForLeaf =
      fontStyle === 'qpc_v2' &&
      (!activeScript || activeScript.source === 'local') &&
      !activeFontItem;
    const isLeafQpcReady =
      wantsQpcForLeaf &&
      leafQpcVerses.length > 0 &&
      Boolean(qpcFontReady[leafPage] || isQpcFontLoaded(leafPage));
    const isLeafQpcPending =
      wantsQpcForLeaf &&
      !isLeafQpcReady &&
      !qpcFontFailed[leafPage] &&
      !qpcDataFailed[leafPage] &&
      !hasQpcFontFailed(leafPage) &&
      !cachedQpcDataFailed.has(leafPage);
    const isLeafQpcActive = isLeafQpcReady;
    const leafQpcLines = isLeafQpcActive ? groupQpcVersesByLine(leafQpcVerses, leafPage) : [];
    const leafSajda = leafSegments.flatMap((seg) =>
      seg.ayahs
        .filter((a) => Boolean(quranInfo?.sajdas[`${seg.surah.number}:${a.n}`]))
        .map((a) => ({
          surahName: seg.surah.name,
          ayahNum: a.n,
          info: quranInfo!.sajdas[`${seg.surah.number}:${a.n}`],
        }))
    )[0];
    const seenQpcAyahRefs = new Set<string>();
    const isOpeningLeaf = leafPage <= 2;

    // Responsive sizing tuned for phones (320px–599px) AND portrait/square tablets
    // so the Mushaf fills the leaf cleanly top-to-bottom without clipping or wasted voids.
    const mobileQpcBaseSize = isOpeningLeaf
      ? isMobileLandscape
        ? 'clamp(19px, 4.3dvh, 29px)'
        : isTablet && !isMobile
        ? 'clamp(28px, min(4.8vw, 3.85dvh), 44px)'
        : 'clamp(19px, min(5.8vw, 3.6dvh), 32px)'
      : isMobileLandscape
      ? 'clamp(15px, 3.4dvh, 23px)'
      : isTablet && !isMobile
      ? 'clamp(21px, min(3.75vw, 3.2dvh), 35px)'
      : 'clamp(14.5px, min(4.65vw, 2.95dvh), 27px)';

    const mobileFallbackBaseSize = isOpeningLeaf
      ? isMobileLandscape
        ? 'clamp(19px, 4.3dvh, 29px)'
        : isTablet && !isMobile
        ? 'clamp(29px, min(4.9vw, 3.95dvh), 45px)'
        : 'clamp(20px, min(6.0vw, 3.7dvh), 33px)'
      : isMobileLandscape
      ? 'clamp(15px, 3.3dvh, 22px)'
      : isTablet && !isMobile
      ? 'clamp(21px, min(3.6vw, 3.0dvh), 34px)'
      : 'clamp(16px, min(4.5vw, 2.65dvh), 26px)';

    return (
      <div
        className={`flex flex-col flex-1 w-full min-h-0 ${
          isOpeningLeaf
            ? 'px-4 py-4 justify-center gap-3'
            : 'px-2.5 py-2 justify-between'
        }`}
      >
        {leafSajda && (
          <div className="shrink-0 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/45 px-2.5 py-1 text-[11px] font-bold text-[#8A6518] dark:text-[#E5C364] flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {isAr
                ? `۩ سجدة تلاوة (${leafSajda.surahName} · آية ${toArabicIndic(leafSajda.ayahNum)})`
                : `۩ Sajda (${leafSajda.surahName} · ${leafSajda.ayahNum})`}
            </span>
          </div>
        )}

        {isLeafQpcPending ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-[#8A6518] dark:text-[#E5C364]">
            <Loader2 className="w-7 h-7 animate-spin opacity-80" />
            <span className="font-quran text-lg opacity-85">
              {isAr ? `جارٍ تجهيز صفحة ${toArabicIndic(leafPage)}...` : `Preparing page ${leafPage}...`}
            </span>
          </div>
        ) : isLeafQpcActive ? (
          <div
            dir="rtl"
            style={{
              fontFamily: `'${getQpcFontFamily(leafPage)}', 'AmiriQuran', 'Amiri', serif`,
              fontSize: mobileQpcBaseSize,
            }}
            className={`w-full flex-1 flex flex-col text-[#102A22] dark:text-[#FBF8F1] ${
              isOpeningLeaf ? 'justify-center gap-2.5 py-1' : 'justify-between py-0.5'
            }`}
          >
            {leafQpcLines.map((line) => {
              const segSurah = line.surahHeaderSurahNumber
                ? surahs.find((s) => s.number === line.surahHeaderSurahNumber)
                : undefined;

              return (
                <React.Fragment key={`mqpc-${leafPage}-${line.lineNumber}`}>
                  {line.surahHeaderSurahNumber && segSurah && (
                    <div className={isOpeningLeaf ? 'py-1 shrink-0' : 'py-0.5 shrink-0'}>
                      {renderCalligraphicSurahBanner(
                        line.surahHeaderSurahNumber,
                        segSurah.name,
                        isOpeningLeaf
                      )}
                      {line.showBismillah && (
                        <div className={isOpeningLeaf ? 'py-1.5' : 'py-0.5'}>
                          <BismillahCalligraphy
                            className={
                              isOpeningLeaf
                                ? 'w-56 h-11 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                                : 'w-44 h-8 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`w-full flex flex-nowrap items-baseline ${
                      line.isCentered ? 'justify-center' : 'justify-between'
                    } overflow-hidden gap-x-[0.03em] leading-[1.46]`}
                  >
                    {line.words.map((word) => {
                      const verseKey = `${word.surahNumber}:${word.ayahNumber}`;
                      const shouldAttachRef = isInteractive && !seenQpcAyahRefs.has(verseKey);
                      if (shouldAttachRef) seenQpcAyahRefs.add(verseKey);

                      const isVerseLive = Boolean(
                        isAnyPlayingSelectedReciter &&
                          word.surahNumber === liveTrackedSurahNum &&
                          word.ayahNumber === liveTrackedAyah
                      );
                      const isExactWordLive = Boolean(
                        isVerseLive &&
                          activeTimeline?.hasWordTiming &&
                          word.char_type_name === 'word' &&
                          word.position === liveTrackedWordPos
                      );
                      const isWordSelected =
                        word.surahNumber === activeSurah.number &&
                        word.ayahNumber === selectedAyah;
                      const isEndGlyph = word.char_type_name === 'end';

                      return (
                        <button
                          key={word.id}
                          ref={
                            shouldAttachRef
                              ? (el) => {
                                  ayahElRefs.current[verseKey] = el;
                                }
                              : undefined
                          }
                          type="button"
                          data-surah={word.surahNumber}
                          data-ayah={word.ayahNumber}
                          data-word-pos={word.position}
                          tabIndex={isInteractive ? 0 : -1}
                          onClick={(e) => {
                            if (!isInteractive || didDragRef.current) return;
                            e.stopPropagation();
                            const targetSurahObj = surahs.find(
                              (s) => s.number === word.surahNumber
                            );
                            if (readingMode === 'audio' && targetSurahObj) {
                              void playSurahAtAyah(targetSurahObj, word.ayahNumber);
                            } else {
                              setActiveSurahNum(word.surahNumber);
                              setSelectedAyah(word.ayahNumber);
                              onRevealMobileAudio?.();
                              setHudOpen(true);
                            }
                          }}
                          aria-label={`Surah ${word.surahNumber} Ayah ${word.ayahNumber}`}
                          className={`inline whitespace-nowrap px-[0.04em] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37] ${
                            isExactWordLive
                              ? 'bg-[#D4AF37]/45 dark:bg-[#E5C364]/35 text-[#07231B] dark:text-white underline decoration-[#B8862D] decoration-2 underline-offset-4'
                              : isVerseLive
                              ? 'bg-[#D4AF37]/20 dark:bg-[#D4AF37]/15 text-[#07231B] dark:text-white'
                              : isWordSelected
                              ? 'bg-[#0D3B2E]/10 dark:bg-white/12'
                              : ''
                          } ${isEndGlyph ? 'text-[#B8862D] dark:text-[#E5C364]' : ''}`}
                        >
                          {word.code_v2}
                        </button>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          /* Balanced AmiriQuran / Riwayah Single-Page Fallback */
          <div
            className={`w-full flex-1 flex flex-col overflow-y-auto ${
              isOpeningLeaf ? 'justify-center gap-3 py-2' : 'justify-between gap-2 py-1'
            }`}
          >
            {leafSegments.map((seg) => {
              const segScriptMap =
                activeScript && activeScript.source !== 'local'
                  ? scriptVersesByKey[`${activeScript.id}:${seg.surah.number}`]
                  : undefined;

              return (
                <div key={`mseg-${leafPage}-${seg.surah.number}`} className="space-y-2">
                  {seg.startsAtAyahOne && (
                    <>
                      {renderCalligraphicSurahBanner(
                        seg.surah.number,
                        seg.surah.name,
                        isOpeningLeaf
                      )}
                      {seg.surah.number !== 1 && seg.surah.number !== 9 && (
                        <div className={isOpeningLeaf ? 'py-1.5' : 'py-0.5'}>
                          <BismillahCalligraphy
                            className={
                              isOpeningLeaf
                                ? 'w-56 h-11 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                                : 'w-44 h-8 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                            }
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div
                    dir="rtl"
                    style={{
                      fontFamily: unicodeFontStack,
                      fontSize: mobileFallbackBaseSize,
                    }}
                    className={`font-quran text-[#102A22] dark:text-[#FBF8F1] ${
                      isOpeningLeaf
                        ? 'text-center leading-[2.25]'
                        : 'text-justify leading-[2.05]'
                    }`}
                  >
                    {seg.ayahs.map((ayah) => {
                      const rawText = segScriptMap?.[ayah.n] || ayah.t;
                      const displayText = stripLeadingBasmalah(
                        seg.surah.number,
                        ayah.n,
                        rawText
                      );
                      const verseKey = `${seg.surah.number}:${ayah.n}`;
                      const isLiveActive = Boolean(
                        isAnyPlayingSelectedReciter &&
                          seg.surah.number === liveTrackedSurahNum &&
                          liveTrackedAyah === ayah.n
                      );
                      const isUserSelected =
                        seg.surah.number === activeSurah.number &&
                        selectedAyah === ayah.n;
                      const isBookmarked =
                        settings.khatmahBookmark?.surah === seg.surah.number &&
                        settings.khatmahBookmark?.ayah === ayah.n;

                      const onActivateAyah = (e?: React.SyntheticEvent) => {
                        if (!isInteractive || didDragRef.current) return;
                        e?.stopPropagation();
                        if (readingMode === 'audio') {
                          void playSurahAtAyah(seg.surah, ayah.n);
                        } else {
                          setActiveSurahNum(seg.surah.number);
                          setSelectedAyah(ayah.n);
                          onRevealMobileAudio?.();
                          setHudOpen(true);
                        }
                      };

                      return (
                        <React.Fragment key={ayah.g}>
                          <span
                            ref={
                              isInteractive
                                ? (el) => {
                                    ayahElRefs.current[verseKey] = el;
                                  }
                                : undefined
                            }
                            role="button"
                            tabIndex={isInteractive ? 0 : -1}
                            data-surah={seg.surah.number}
                            data-ayah={ayah.n}
                            data-live-ayah={isLiveActive ? 'true' : undefined}
                            onClick={(e) => onActivateAyah(e)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onActivateAyah(e);
                              }
                            }}
                            aria-label={`Surah ${seg.surah.number} Ayah ${ayah.n}`}
                            style={{boxDecorationBreak: 'clone'}}
                            className={`inline rounded px-0.5 transition-colors cursor-pointer ${
                              isLiveActive
                                ? 'bg-[#D4AF37]/20 dark:bg-[#D4AF37]/15 text-[#07231B] dark:text-white'
                                : isUserSelected
                                ? 'bg-[#0D3B2E]/10 dark:bg-white/12'
                                : ''
                            }`}
                          >
                            {renderAyahWithEndMedallion(
                              displayText,
                              ayah.n,
                              isBookmarked,
                              isLiveActive && activeTimeline?.hasWordTiming
                                ? liveTrackedWordPos
                                : undefined
                            )}
                          </span>{' '}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderMobileSinglePageMushaf = () => {
    if (!activeSurah) return null;
    const displayPage =
      mobileFlip && mobileFlip.phase === 'completing'
        ? mobileFlip.targetPage
        : activePage;
    const leafMeta = getPageMetaSummary(surahs, displayPage);
    const leafSegments = getSegmentsForMushafPage(surahs, displayPage);
    const firstSeg = leafSegments[0];
    const firstAyah = firstSeg?.ayahs[0];
    const firstAyahMeta = firstAyah
      ? quranInfo?.ayahMeta[`${firstSeg.surah.number}:${firstAyah.n}`]
      : undefined;

    const isZoomed = mobileZoom > 1.01;
    const isFlipping = Boolean(mobileFlip && !isZoomed);
    const flip = mobileFlip;
    const isAnimating =
      flip?.phase === 'completing' || flip?.phase === 'canceling';
    const animTransition = isAnimating
      ? flip?.phase === 'completing'
        ? 'transform 280ms cubic-bezier(0.22, 0.9, 0.25, 1), opacity 280ms ease'
        : 'transform 210ms cubic-bezier(0.22, 0.85, 0.3, 1), opacity 210ms ease'
      : 'none';

    const p = flip ? flip.progress : 0;
    const currentIsOpening = activePage <= 2;
    const targetIsOpening = flip ? flip.targetPage <= 2 : false;

    // 3D right-spine curl transforms mimicking turning real pages of a printed Arabic Mushaf
    const activeTurnStyle: React.CSSProperties | undefined =
      flip && flip.direction === 'next'
        ? {
            transformOrigin: 'right center',
            transform: `translate3d(${p * 18}%, 0, 0) rotateY(${p * 82}deg)`,
            opacity: p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1,
            transition: animTransition,
            boxShadow: `-18px 0 38px rgba(7, 35, 27, ${Math.min(0.38, p * 0.45)})`,
            zIndex: 20,
          }
        : undefined;

    const prevEnteringStyle: React.CSSProperties | undefined =
      flip && flip.direction === 'prev'
        ? {
            transformOrigin: 'right center',
            transform: `translate3d(${(1 - p) * 18}%, 0, 0) rotateY(${(1 - p) * 82}deg)`,
            opacity: p < 0.28 ? Math.min(1, p / 0.28) : 1,
            transition: animTransition,
            boxShadow: `-18px 0 38px rgba(7, 35, 27, ${Math.min(0.38, (1 - p) * 0.45)})`,
            zIndex: 20,
          }
        : undefined;

    const castShadeOpacity =
      flip && flip.direction === 'next'
        ? Math.max(0, (1 - p) * 0.28)
        : flip && flip.direction === 'prev'
        ? Math.max(0, p * 0.28)
        : 0;

    return (
      <div
        data-testid="mobile-mushaf-shell"
        dir={isAr ? 'rtl' : 'ltr'}
        className="mobile-mushaf-shell bg-[#EFE7D4] dark:bg-[#051812]"
      >
        {/* Minimal single top bar (safe-area aware, updates live during page flip) */}
        <header className="mobile-mushaf-topbar flex items-center justify-between gap-1.5 rounded-xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/40 shadow-sm">
          <div className="flex items-center gap-1.5 min-w-0">
            {onExitQuran && (
              <button
                type="button"
                data-testid="mushaf-exit-btn"
                aria-label={isAr ? 'العودة إلى الرئيسية' : 'Exit to Home'}
                onClick={() => onExitQuran()}
                className="w-9 h-9 rounded-lg bg-[#D4AF37] text-[#07231B] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
            )}
            <span className="font-quran text-base sm:text-lg font-bold text-[#E5C364] truncate">
              {leafMeta.primarySurah?.name || activeSurah.name}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 text-[11px] font-bold">
            {(loadingPageLayout || loadingScript) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5C364]" />
            )}
            <button
              type="button"
              onClick={() => {
                setHudOpen(true);
                setActiveSheet('pages');
              }}
              aria-label={isAr ? 'الانتقال إلى صفحة' : 'Jump to page'}
              className="px-2 py-1 rounded-lg bg-white/10 text-[#E5C364] whitespace-nowrap cursor-pointer"
            >
              {isAr
                ? `ج${toArabicIndic(leafMeta.juzNumber)}${firstAyahMeta ? `·ر${toArabicIndic(firstAyahMeta[2])}` : ''} · ص${toArabicIndic(displayPage)}`
                : `J${leafMeta.juzNumber} · P${displayPage}`}
            </button>
            <button
              type="button"
              onClick={cycleMobileZoom}
              aria-label={isAr ? 'تكبير الصفحة' : 'Zoom page'}
              className={`h-9 px-1.5 rounded-lg border text-[11px] font-clock flex items-center gap-0.5 cursor-pointer ${
                isZoomed
                  ? 'bg-[#D4AF37] text-[#07231B] border-[#D4AF37]'
                  : 'border-[#D4AF37]/35 text-[#E5C364] hover:bg-white/10'
              }`}
            >
              <ZoomIn className="w-3.5 h-3.5" />
              {isZoomed && <span>{mobileZoom}x</span>}
            </button>
            <button
              type="button"
              data-testid="mushaf-hud-toggle"
              aria-label={isAr ? 'خيارات المصحف' : 'Mushaf Menu'}
              onClick={() => {
                onRevealMobileAudio?.();
                setHudOpen((v) => !v);
              }}
              className="w-9 h-9 rounded-lg border border-[#D4AF37]/35 text-[#E5C364] hover:bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Physical Paper 3D Page-Flip Stage: One visible page at rest, dual stacked leaves during turn */}
        <div
          data-testid="mobile-mushaf-viewport"
          data-mushaf-page={activePage}
          className={`mobile-mushaf-stage rounded-2xl ${isZoomed ? 'is-zoomed' : ''}`}
          onTouchStart={handleMobileTouchStart}
          onTouchMove={handleMobileTouchMove}
          onTouchEnd={handleMobileTouchEnd}
          onTouchCancel={handleMobileTouchEnd}
          onClick={handleMobileReadingTap}
        >
          {/* Under-layer when flipping forward (next page revealed underneath current turning leaf) */}
          {isFlipping && flip?.direction === 'next' && (
            <div
              aria-hidden="true"
              className={`mobile-mushaf-layer ${
                targetIsOpening ? 'mobile-mushaf-paper-opening' : 'mobile-mushaf-paper'
              }`}
              style={{zIndex: 10}}
            >
              <div className="mobile-mushaf-spine" />
              {renderMobileLeafContent(flip.targetPage, false)}
              <div
                className="mobile-mushaf-fold-shade"
                style={{
                  background: `linear-gradient(to left, rgba(7, 35, 27, ${castShadeOpacity}) 0%, rgba(7, 35, 27, ${castShadeOpacity * 0.35}) 35%, transparent 72%)`,
                  transition: animTransition,
                }}
              />
            </div>
          )}

          {/* Active Current Page Leaf (lifts right-ward on forward flip, stays base on backward flip) */}
          <div
            style={
              isZoomed
                ? {width: `${Math.round(mobileZoom * 100)}%`}
                : activeTurnStyle || {zIndex: 15}
            }
            className={`mobile-mushaf-layer ${isZoomed ? 'is-zoomed-flow' : ''} ${
              currentIsOpening ? 'mobile-mushaf-paper-opening' : 'mobile-mushaf-paper'
            }`}
          >
            <div className="mobile-mushaf-spine" />
            {renderMobileLeafContent(activePage, true)}
            {isFlipping && flip?.direction === 'next' && (
              <>
                <div
                  className="mobile-mushaf-page-edge-glow"
                  style={{opacity: Math.min(1, p * 2.2), transition: animTransition}}
                />
                <div
                  className="mobile-mushaf-fold-shade"
                  style={{
                    background: `linear-gradient(to right, rgba(255, 250, 235, ${p * 0.14}) 0%, transparent 45%, rgba(7, 35, 27, ${p * 0.16}) 100%)`,
                    transition: animTransition,
                  }}
                />
              </>
            )}
            {isFlipping && flip?.direction === 'prev' && (
              <div
                className="mobile-mushaf-fold-shade"
                style={{
                  background: `linear-gradient(to left, rgba(7, 35, 27, ${castShadeOpacity}) 0%, rgba(7, 35, 27, ${castShadeOpacity * 0.35}) 35%, transparent 72%)`,
                  transition: animTransition,
                }}
              />
            )}
          </div>

          {/* Returning Previous Page Leaf (sweeps smoothly back down from right spine onto top) */}
          {isFlipping && flip?.direction === 'prev' && (
            <div
              aria-hidden="true"
              className={`mobile-mushaf-layer ${
                targetIsOpening ? 'mobile-mushaf-paper-opening' : 'mobile-mushaf-paper'
              }`}
              style={prevEnteringStyle}
            >
              <div className="mobile-mushaf-spine" />
              {renderMobileLeafContent(flip.targetPage, false)}
              <div
                className="mobile-mushaf-page-edge-glow"
                style={{opacity: Math.min(1, (1 - p) * 2.2), transition: animTransition}}
              />
              <div
                className="mobile-mushaf-fold-shade"
                style={{
                  background: `linear-gradient(to right, rgba(255, 250, 235, ${(1 - p) * 0.14}) 0%, transparent 45%, rgba(7, 35, 27, ${(1 - p) * 0.16}) 100%)`,
                  transition: animTransition,
                }}
              />
            </div>
          )}
        </div>

        {/* Compact Single Bottom Navigation Strip (triggers smooth physical flip animation) */}
        <footer className="mobile-mushaf-bottombar flex items-center justify-between gap-2 rounded-xl bg-[#FDF9EE] dark:bg-[#0D3227] border border-[#D4AF37]/40 shadow-sm text-xs font-bold">
          <button
            type="button"
            disabled={displayPage <= 1}
            onClick={() => triggerMobileFlip('prev')}
            className="min-h-[38px] px-3 rounded-lg border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] disabled:opacity-40 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
            <span>{isAr ? 'السابقة' : 'Prev'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHudOpen(true);
              setActiveSheet('pages');
            }}
            aria-label={isAr ? 'اختيار رقم الصفحة' : 'Select page number'}
            className="min-h-[38px] px-3 rounded-lg font-clock text-[#8A6518] dark:text-[#E5C364] hover:bg-[#D4AF37]/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            — {toArabicIndic(displayPage)} / {toArabicIndic(604)} —
          </button>

          <button
            type="button"
            disabled={displayPage >= 604}
            onClick={() => triggerMobileFlip('next')}
            className="min-h-[38px] px-3 rounded-lg bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] disabled:opacity-40 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{isAr ? 'التالية' : 'Next'}</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </footer>
      </div>
    );
  };

  if (singlePageMode && effectiveLayoutMode !== 'surah') {
    return (
      <div
        data-testid="quran-fullscreen-shell"
        className="relative h-[100dvh] w-full overflow-hidden bg-[#EFE7D4] dark:bg-[#051812]"
      >
        {renderMobileSinglePageMushaf()}

        {/* Shared HUD Top & Bottom Bars when toggled */}
        {hudOpen && activeSurah && (
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            data-testid="mushaf-hud-top"
            className="fixed top-0 inset-x-0 z-40 bg-[#07231B]/95 backdrop-blur-md border-b border-[#D4AF37]/45 text-[#FBF8F1] shadow-xl px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {onExitQuran && (
                  <button
                    type="button"
                    onClick={onExitQuran}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#07231B] text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>{isAr ? 'الرئيسية' : 'Home'}</span>
                  </button>
                )}
                <span className="font-quran text-lg font-bold text-[#E5C364] truncate">
                  {activeSurah.name}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSwitchReadingMode(readingMode === 'audio' ? 'silent' : 'audio')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D3B2E] border border-[#D4AF37]/40 text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {readingMode === 'audio' ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تلاوة' : 'Audio'}</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>{isAr ? 'صامت' : 'Silent'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={saveCurrentBookmark}
                  className="p-2 rounded-lg border border-[#D4AF37]/40 text-[#E5C364] cursor-pointer"
                  aria-label={isAr ? 'حفظ علامة' : 'Bookmark'}
                >
                  <Bookmark className="w-3.5 h-3.5 fill-[#D4AF37]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setHudOpen(false);
                  }}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-2 rounded-lg bg-white/10 text-[#FBF8F1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {hudOpen && (
          <nav
            dir={isAr ? 'rtl' : 'ltr'}
            data-testid="mushaf-hud-bottom"
            aria-label={isAr ? 'شريط أدوات المصحف' : 'Mushaf Tools Dock'}
            className="fixed bottom-0 inset-x-0 z-40 bg-[#07231B]/97 backdrop-blur-md border-t border-[#D4AF37]/45 text-[#FBF8F1] shadow-2xl px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  {id: 'surahs', labelAr: 'الفهرس', labelEn: 'Surahs', Icon: HUD_BAR_ICONS.List},
                  {id: 'juz', labelAr: 'الأجزاء', labelEn: 'Juz', Icon: HUD_BAR_ICONS.Layers},
                  {id: 'pages', labelAr: 'الصفحات', labelEn: 'Pages', Icon: HUD_BAR_ICONS.ScrollText},
                  {id: 'tafseer', labelAr: 'التفسير', labelEn: 'Tafseer', Icon: Languages},
                  {id: 'reciters', labelAr: 'القراء', labelEn: 'Reciters', Icon: Headphones},
                  {id: 'search', labelAr: 'البحث', labelEn: 'Search', Icon: HUD_BAR_ICONS.Search},
                  {id: 'appearance', labelAr: 'الخط', labelEn: 'Fonts', Icon: Sliders},
                  {id: 'more', labelAr: 'المزيد', labelEn: 'More', Icon: HUD_BAR_ICONS.Compass},
                ] as const
              ).map(({id, labelAr, labelEn, Icon}) => {
                const isSelected = activeSheet === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveSheet((prev) => (prev === id ? 'none' : id))}
                    className={`min-h-[44px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#07231B]'
                        : 'text-[#FBF8F1]/90 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-full">{isAr ? labelAr : labelEn}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        <MushafHudSheets
          activeSheet={activeSheet}
          onCloseSheet={() => setActiveSheet('none')}
          onCloseAllHud={() => {
            setActiveSheet('none');
            setHudOpen(false);
          }}
          settings={settings}
          labels={labels}
          surahs={surahs}
          activeSurah={activeSurah}
          activePage={activePage}
          visiblePages={visiblePages}
          selectedAyah={selectedAyah}
          onJumpToSurah={jumpToSurah}
          onJumpToPage={jumpToPage}
          surahQuery={surahQuery}
          onChangeSurahQuery={setSurahQuery}
          filteredSurahs={filteredSurahs}
          juzSchedule={juzSchedule}
          pageJumpInput={pageJumpInput}
          onChangePageJumpInput={setPageJumpInput}
          ayahSearchQuery={ayahSearchQuery}
          onChangeAyahSearchQuery={setAyahSearchQuery}
          globalAyahMatches={globalAyahMatches}
          fontStyle={fontStyle}
          onSelectBuiltinFontStyle={setFontStyle}
          quranCatalog={quranCatalog}
          activeScript={activeScript}
          activeFontItem={activeFontItem}
          onUpdateSettings={onUpdateSettings}
          activeEdition={activeEdition}
          activeTranslitEdition={activeTranslitEdition}
          editionFilter={editionFilter}
          onChangeEditionFilter={setEditionFilter}
          editionQuery={editionQuery}
          onChangeEditionQuery={setEditionQuery}
          filteredEditions={filteredEditions}
          editionVersesByKey={editionVersesByKey}
          translationsEn={translationsEn}
          loadingEdition={loadingEdition}
          editionError={editionError}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          readingMode={readingMode}
          onSwitchReadingMode={handleSwitchReadingMode}
          reciters={reciters}
          filteredReciters={filteredReciters}
          totalMoshafsCount={totalMoshafsCount}
          selectedReciter={selectedReciter}
          selectedMoshaf={selectedMoshaf}
          loadedAudioSurah={loadedAudioSurah}
          isAnyPlayingSelectedReciter={isAnyPlayingSelectedReciter}
          isAudioPlaying={isAudioPlaying}
          audioCurrentTime={audioCurrentTime}
          audioDuration={audioDuration}
          loadingTimeline={loadingTimeline}
          activeTimeline={activeTimeline}
          syncModeBadgeLabel={syncModeBadgeLabel}
          liveTrackedAyah={liveTrackedAyah}
          repeatMode={repeatMode}
          onChangeRepeatMode={setRepeatMode}
          repeatRangeStart={repeatRangeStart}
          onChangeRepeatRangeStart={setRepeatRangeStart}
          repeatRangeEnd={repeatRangeEnd}
          onChangeRepeatRangeEnd={setRepeatRangeEnd}
          onSelectReciterPreservingVerse={handleSelectReciterPreservingVerse}
          onPlaySurahAtAyah={(s, a) => void playSurahAtAyah(s, a)}
          onPlaySurah={(s, sec) => void handlePlaySurah(s, sec)}
          onToggleGlobalAudio={onToggleGlobalAudio}
          onStopAudio={onStopAudio}
          onSeekAudio={onSeekAudio}
          onStepVerse={handleStepVerse}
          onStepSurah={handleStepSurah}
          reciterDrawerTab={reciterDrawerTab}
          onChangeReciterDrawerTab={setReciterDrawerTab}
          reciterSyncFilter={reciterSyncFilter}
          onChangeReciterSyncFilter={setReciterSyncFilter}
          reciterQuery={reciterQuery}
          onChangeReciterQuery={setReciterQuery}
          ayahReciterQuery={ayahReciterQuery}
          onChangeAyahReciterQuery={setAyahReciterQuery}
          filteredAyahReciters={filteredAyahReciters}
          activeAyahReciter={activeAyahReciter}
          showAddReciter={showAddReciter}
          onToggleShowAddReciter={() => {
            setShowAddReciter((v) => !v);
            setCustomReciterError(null);
          }}
          customReciterNameAr={customReciterNameAr}
          onChangeCustomReciterNameAr={setCustomReciterNameAr}
          customReciterNameEn={customReciterNameEn}
          onChangeCustomReciterNameEn={setCustomReciterNameEn}
          customMoshafName={customMoshafName}
          onChangeCustomMoshafName={setCustomMoshafName}
          customServerUrl={customServerUrl}
          onChangeCustomServerUrl={setCustomServerUrl}
          customReciterError={customReciterError}
          onAddCustomReciter={handleAddCustomReciter}
          onDeleteCustomReciter={handleDeleteCustomReciter}
          syncingReciters={syncingReciters}
          onSyncOnlineReciters={() => void handleSyncOnlineReciters()}
          reciterSyncNotice={reciterSyncNotice}
          cachedKeys={cachedKeys}
          downloadingKey={downloadingKey}
          batchProgress={batchProgress}
          downloadError={downloadError}
          onDownloadSurah={(s) => void handleDownloadSurah(s)}
          onBatchDownloadShortSurahs={() => void handleBatchDownloadShortSurahs()}
          moreTab={moreTab}
          onChangeMoreTab={setMoreTab}
          activeBitaqah={activeBitaqah}
          onPlayCardAudio={onPlayCardAudio}
          arabicTafseerId={arabicTafseerId}
          onChangeArabicTafseerId={setArabicTafseerId}
          quranInfo={quranInfo}
        />
      </div>
    );
  }

  return (
    <div
      data-testid="quran-fullscreen-shell"
      className={`desktop-mushaf-shell relative min-h-[100dvh] w-full flex flex-col justify-between bg-[#F4EFE3] dark:bg-[#071E17] islamic-lattice-bg p-1 sm:p-2 ${
        hudOpen ? 'pb-20 pt-14' : ''
      }`}
    >
      {/* TAP-TO-REVEAL FLOATING TOP BAR */}
      {hudOpen && activeSurah && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-testid="mushaf-hud-top"
          className="fixed top-0 inset-x-0 z-40 bg-[#07231B]/95 backdrop-blur-md border-b border-[#D4AF37]/45 text-[#FBF8F1] shadow-xl px-3 sm:px-5 py-2.5"
        >
          <div className="max-w-[1720px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {onExitQuran && (
                <button
                  type="button"
                  onClick={onExitQuran}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#07231B] text-[11px] font-bold hover:bg-[#e5c364] cursor-pointer shrink-0"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الرئيسية' : 'Home'}</span>
                </button>
              )}
              <span className="font-quran text-lg sm:text-xl font-bold text-[#E5C364] truncate">
                {activeSurah.name}
              </span>
              <span className="text-xs text-[#FBF8F1]/80 font-medium truncate">
                {isAr
                  ? `· صفحة ${toArabicIndic(activePage)} / ٦٠٤ · الجزء ${toArabicIndic(pageMeta.juzNumber)} · ${
                      effectiveLayoutMode === 'mushaf_spread'
                        ? 'صفحتين متقابلتين'
                        : effectiveLayoutMode === 'mushaf'
                        ? 'صفحة واحدة'
                        : 'عرض السورة والترجمة'
                    }`
                  : `· Page ${activePage} / 604 · Juz ${pageMeta.juzNumber}`}
              </span>
              {activeScript && activeScript.source !== 'local' && (
                <span className="text-[11px] font-bold text-[#E5C364] border border-[#D4AF37]/40 rounded px-2 py-0.5">
                  {activeScript.labelAr}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Reading Mode Audio / Silent Quick Toggle */}
              <div className="flex items-center p-0.5 bg-[#0D3B2E] rounded-lg border border-[#D4AF37]/30">
                <button
                  type="button"
                  onClick={() => handleSwitchReadingMode('audio')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    readingMode === 'audio' ? 'bg-[#D4AF37] text-[#07231B]' : 'text-[#FBF8F1]/80'
                  }`}
                >
                  <Volume2 className="w-3 h-3" />
                  <span>{isAr ? 'التلاوة' : 'Audio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchReadingMode('silent')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    readingMode === 'silent' ? 'bg-[#D4AF37] text-[#07231B]' : 'text-[#FBF8F1]/80'
                  }`}
                >
                  <VolumeX className="w-3 h-3" />
                  <span>{isAr ? 'صامتة' : 'Silent'}</span>
                </button>
              </div>

              {(selectedAyah || liveTrackedAyah) && readingMode === 'audio' && (
                <button
                  type="button"
                  onClick={() =>
                    void playSurahAtAyah(activeSurah, selectedAyah || liveTrackedAyah || 1)
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#07231B] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>
                    {isAr
                      ? `تلاوة آية ${toArabicIndic(selectedAyah || liveTrackedAyah || 1)}`
                      : `Play ${selectedAyah || liveTrackedAyah || 1}`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={saveCurrentBookmark}
                className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 text-[11px] font-bold text-[#E5C364] hover:bg-white/10 flex items-center gap-1 cursor-pointer"
              >
                <Bookmark className="w-3 h-3 fill-[#D4AF37]" />
                <span>{isAr ? 'حفظ علامة' : 'Bookmark'}</span>
              </button>

              {settings.khatmahBookmark && (
                <button
                  type="button"
                  onClick={jumpToSavedBookmark}
                  className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 text-[11px] font-bold text-[#FBF8F1] hover:bg-white/10 cursor-pointer"
                >
                  {isAr ? 'انتقال للعلامة' : 'Go Bookmark'}
                </button>
              )}

              {viewMode === 'translation' && (
                <button
                  type="button"
                  onClick={() => setViewMode('book')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? 'العودة للمصحف' : 'Mushaf Book'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  setHudOpen(false);
                }}
                aria-label={isAr ? 'إغلاق القائمة' : 'Close HUD'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FBF8F1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN MUSHAF BOOK VIEW OR OPTIONAL TRANSLATION VIEW */}
      {activeSurah && (
        <>
          {effectiveLayoutMode !== 'surah' ? (
            (() => {
              const renderMushafLeaf = (leafPage: number, isSpreadLeaf = false) => {
                const leafMeta = getPageMetaSummary(surahs, leafPage);
                const leafSegments = getSegmentsForMushafPage(surahs, leafPage);
                const leafQpcVerses = qpcPagesCache[leafPage] || [];
                const wantsQpcForLeaf =
                  fontStyle === 'qpc_v2' &&
                  (!activeScript || activeScript.source === 'local') &&
                  !activeFontItem;
                const isLeafQpcReady =
                  wantsQpcForLeaf &&
                  leafQpcVerses.length > 0 &&
                  Boolean(qpcFontReady[leafPage] || isQpcFontLoaded(leafPage));
                const isLeafQpcPending =
                  wantsQpcForLeaf &&
                  !isLeafQpcReady &&
                  !qpcFontFailed[leafPage] &&
                  !qpcDataFailed[leafPage] &&
                  !hasQpcFontFailed(leafPage) &&
                  !cachedQpcDataFailed.has(leafPage);
                const isLeafQpcActive = isLeafQpcReady;
                const leafQpcLines = isLeafQpcActive
                  ? groupQpcVersesByLine(leafQpcVerses, leafPage)
                  : [];
                const leafSajda = leafSegments.flatMap((seg) =>
                  seg.ayahs
                    .filter((a) => Boolean(quranInfo?.sajdas[`${seg.surah.number}:${a.n}`]))
                    .map((a) => ({
                      surahName: seg.surah.name,
                      ayahNum: a.n,
                      info: quranInfo!.sajdas[`${seg.surah.number}:${a.n}`],
                    }))
                )[0];
                const firstSeg = leafSegments[0];
                const firstAyah = firstSeg?.ayahs[0];
                const firstAyahMeta = firstAyah
                  ? quranInfo?.ayahMeta[`${firstSeg.surah.number}:${firstAyah.n}`]
                  : undefined;
                const seenQpcAyahRefs = new Set<string>();

                const isOpeningLeaf = leafPage <= 2;

                const leafFontSizeClass = isSpreadLeaf
                  ? isOpeningLeaf
                    ? 'text-[clamp(22px,5.2vw,var(--leaf-max))] lg:text-[clamp(28px,min(3.1vw,4.9vh),var(--leaf-max))]'
                    : 'text-[clamp(18px,4.55vw,var(--leaf-max))] lg:text-[clamp(21px,min(2.45vw,3.55vh),var(--leaf-max))]'
                  : isOpeningLeaf
                  ? 'text-[clamp(22px,min(5.2vw,4.9vh),var(--leaf-max))]'
                  : 'text-[clamp(19px,min(3.8vw,3.5vh),var(--leaf-max))]';

                const qpcFontSizeClass = isSpreadLeaf
                  ? isOpeningLeaf
                    ? 'text-[clamp(21px,5.0vw,var(--qpc-max))] lg:text-[clamp(28px,min(3.0vw,4.85vh),var(--qpc-max))]'
                    : 'text-[clamp(17px,4.45vw,var(--qpc-max))] lg:text-[clamp(21px,min(2.4vw,3.55vh),var(--qpc-max))]'
                  : isOpeningLeaf
                  ? 'text-[clamp(21px,min(5.0vw,4.8vh),var(--qpc-max))]'
                  : 'text-[clamp(18px,min(3.6vw,3.45vh),var(--qpc-max))]';

                const leafMaxPx = isSpreadLeaf
                  ? isOpeningLeaf
                    ? Math.max(44, Math.min(56, settings.quranFontSize + 20))
                    : Math.max(33, Math.min(42, settings.quranFontSize + 8))
                  : isOpeningLeaf
                  ? Math.max(44, Math.min(56, settings.quranFontSize + 20))
                  : Math.max(33, Math.min(42, settings.quranFontSize + 8));

                const qpcMaxPx = isSpreadLeaf
                  ? isOpeningLeaf
                    ? Math.max(42, Math.min(54, settings.quranFontSize + 18))
                    : Math.max(32, Math.min(40, settings.quranFontSize + 6))
                  : isOpeningLeaf
                  ? Math.max(42, Math.min(54, settings.quranFontSize + 18))
                  : Math.max(32, Math.min(40, settings.quranFontSize + 6));

                return (
                  <article
                    key={`mushaf-leaf-${leafPage}`}
                    data-mushaf-page={leafPage}
                    onClick={() => setHudOpen((v) => !v)}
                    className={`${
                      isSpreadLeaf
                        ? 'w-full h-full flex flex-col justify-between'
                        : 'w-full min-h-[calc(100dvh-1.25rem)] max-w-4xl mx-auto flex flex-col justify-between'
                    } rounded-2xl bg-[#FDF9EE] dark:bg-[#08241C] ${
                      isSpreadLeaf ? 'px-3 py-2 sm:px-5 sm:py-2.5' : 'px-4 py-3 sm:px-8 sm:py-4'
                    } space-y-1 cursor-pointer select-text ${
                      isOpeningLeaf ? 'mushaf-opening-frame' : 'mushaf-frame'
                    }`}
                  >
                    <div className="flex-1 flex flex-col gap-1.5">
                      {/* Traditional Minimal Madinah Leaf Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#8A6518] dark:text-[#E5C364] border-b border-[#D4AF37]/30 pb-2">
                        <span>
                          {isAr
                            ? `الجزء ${toArabicIndic(leafMeta.juzNumber)}`
                            : `Juz ${leafMeta.juzNumber}`}
                          {firstAyahMeta && (
                            <>
                              {isAr
                                ? ` · ربع ${toArabicIndic(firstAyahMeta[2])}`
                                : ` · Rub ${firstAyahMeta[2]}`}
                            </>
                          )}
                        </span>

                        <span className="font-quran text-lg sm:text-2xl text-[#0D3B2E] dark:text-[#E5C364]">
                          {leafMeta.primarySurah?.name || activeSurah.name}
                        </span>

                        <div className="flex items-center gap-1.5 font-clock">
                          {(loadingPageLayout || loadingScript) && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                          )}
                          <span className="me-1">
                            {isAr ? `صفحة ${toArabicIndic(leafPage)}` : `Page ${leafPage}`}
                          </span>
                          <button
                            type="button"
                            data-testid="mushaf-hud-toggle"
                            aria-label={isAr ? 'خيارات المصحف' : 'Mushaf Menu'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHudOpen((v) => !v);
                            }}
                            className="p-1.5 rounded-lg border border-[#D4AF37]/35 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
                          >
                            <Menu className="w-3.5 h-3.5" />
                          </button>
                          {onExitQuran && (
                            <button
                              type="button"
                              data-testid="mushaf-exit-btn"
                              aria-label={isAr ? 'العودة إلى الرئيسية' : 'Exit to Home'}
                              onClick={(e) => {
                                e.stopPropagation();
                                onExitQuran();
                              }}
                              className={`${
                                isSpreadLeaf && leafPage % 2 !== 0 ? 'lg:hidden inline-flex' : 'inline-flex'
                              } items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-[11px] font-bold cursor-pointer`}
                            >
                              <Home className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{isAr ? 'الرئيسية' : 'Home'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className={`flex-1 flex flex-col ${
                          isOpeningLeaf ? 'justify-center space-y-3' : 'justify-between gap-2'
                        }`}
                      >

                      {leafSajda && (
                        <div className="rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/40 px-3 py-1 text-xs font-bold text-[#8A6518] dark:text-[#E5C364] flex items-center justify-center gap-1.5 shrink-0">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isAr
                              ? `۩ سجدة تلاوة (${leafSajda.surahName} · الآية ${toArabicIndic(leafSajda.ayahNum)} — ${leafSajda.info.obligatory ? 'واجبة' : 'مستحبة'})`
                              : `۩ Sajda (${leafSajda.surahName} · ${leafSajda.ayahNum})`}
                          </span>
                        </div>
                      )}

                      {/* QPC V2 Exact 15-Line Madinah Mushaf Render (Hafs Default) */}
                      {isLeafQpcPending ? (
                        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-16 text-[#8A6518] dark:text-[#E5C364]">
                          <Loader2 className="w-7 h-7 animate-spin opacity-80" />
                          <span className="font-quran text-lg opacity-85">
                            {isAr ? `جارٍ تجهيز صفحة ${toArabicIndic(leafPage)}...` : `Preparing page ${leafPage}...`}
                          </span>
                        </div>
                      ) : isLeafQpcActive ? (
                        <div
                          dir="rtl"
                          style={{
                            fontFamily: `'${getQpcFontFamily(leafPage)}', 'AmiriQuran', 'Amiri', serif`,
                            '--qpc-max': `${qpcMaxPx}px`,
                          } as React.CSSProperties}
                          className={`${qpcFontSizeClass} flex-1 flex flex-col text-[#0D3B2E] dark:text-[#FBF8F1] ${
                            isOpeningLeaf ? 'justify-center space-y-1.5' : 'justify-between py-0.5'
                          }`}
                        >
                          {leafQpcLines.map((line) => {
                            const segSurah = line.surahHeaderSurahNumber
                              ? surahs.find((s) => s.number === line.surahHeaderSurahNumber)
                              : undefined;

                            return (
                              <React.Fragment key={`qpc-l-${leafPage}-${line.lineNumber}`}>
                                {line.surahHeaderSurahNumber && segSurah && (
                                  <div className={isOpeningLeaf ? 'pt-0.5 pb-2.5' : 'pt-0.5 pb-1'}>
                                    {renderCalligraphicSurahBanner(
                                      line.surahHeaderSurahNumber,
                                      segSurah.name,
                                      isOpeningLeaf
                                    )}
                                    {line.showBismillah && (
                                      <div className={isOpeningLeaf ? 'py-2' : 'py-0.5'}>
                                        <BismillahCalligraphy
                                          className={
                                            isOpeningLeaf
                                              ? 'w-64 sm:w-80 h-14 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                                              : undefined
                                          }
                                        />
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div
                                  className={`${
                                    isOpeningLeaf ? 'leading-[1.78]' : 'leading-[1.49]'
                                  } flex flex-nowrap items-baseline justify-center overflow-hidden gap-x-[0.04em]`}
                                >
                                  {line.words.map((word) => {
                                    const verseKey = `${word.surahNumber}:${word.ayahNumber}`;
                                    const shouldAttachRef = !seenQpcAyahRefs.has(verseKey);
                                    if (shouldAttachRef) seenQpcAyahRefs.add(verseKey);

                                    const isVerseLive = Boolean(
                                      isAnyPlayingSelectedReciter &&
                                        word.surahNumber === liveTrackedSurahNum &&
                                        word.ayahNumber === liveTrackedAyah
                                    );
                                    const isExactWordLive = Boolean(
                                      isVerseLive &&
                                        activeTimeline?.hasWordTiming &&
                                        word.char_type_name === 'word' &&
                                        word.position === liveTrackedWordPos
                                    );
                                    const isWordSelected =
                                      word.surahNumber === activeSurah.number &&
                                      word.ayahNumber === selectedAyah;
                                    const isEndGlyph = word.char_type_name === 'end';

                                    return (
                                      <button
                                        key={word.id}
                                        ref={
                                          shouldAttachRef
                                            ? (el) => {
                                                ayahElRefs.current[verseKey] = el;
                                              }
                                            : undefined
                                        }
                                        type="button"
                                        data-surah={word.surahNumber}
                                        data-ayah={word.ayahNumber}
                                        data-word-pos={word.position}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const targetSurahObj = surahs.find(
                                            (s) => s.number === word.surahNumber
                                          );
                                          if (readingMode === 'audio' && targetSurahObj) {
                                            void playSurahAtAyah(targetSurahObj, word.ayahNumber);
                                          } else {
                                            setActiveSurahNum(word.surahNumber);
                                            setSelectedAyah(word.ayahNumber);
                                            setHudOpen(true);
                                          }
                                        }}
                                        aria-label={`Surah ${word.surahNumber} Ayah ${word.ayahNumber}`}
                                        className={`inline whitespace-nowrap px-[0.08em] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37] ${
                                          isExactWordLive
                                            ? 'bg-[#D4AF37]/42 dark:bg-[#E5C364]/35 text-[#07231B] dark:text-white underline decoration-[#B8862D] decoration-2 underline-offset-4'
                                            : isVerseLive
                                            ? 'bg-[#D4AF37]/18 dark:bg-[#D4AF37]/15 text-[#07231B] dark:text-white'
                                            : isWordSelected
                                            ? 'bg-[#0D3B2E]/10 dark:bg-white/12'
                                            : 'hover:bg-[#D4AF37]/15 dark:hover:bg-white/10'
                                        } ${isEndGlyph ? 'text-[#B8862D] dark:text-[#E5C364]' : ''}`}
                                      >
                                        {word.code_v2}
                                      </button>
                                    );
                                  })}
                                </div>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      ) : (
                        /* Full-Glyph AmiriQuran Continuous Flow (Riwayat + Offline Fallback + Curated Fonts) */
                        <div className="space-y-5">
                          {leafSegments.map((seg) => {
                            const segScriptMap =
                              activeScript && activeScript.source !== 'local'
                                ? scriptVersesByKey[`${activeScript.id}:${seg.surah.number}`]
                                : undefined;

                            return (
                              <div
                                key={`seg-${leafPage}-${seg.surah.number}`}
                                className="space-y-3"
                              >
                                {seg.startsAtAyahOne && (
                                  <>
                                    {renderCalligraphicSurahBanner(
                                      seg.surah.number,
                                      seg.surah.name,
                                      isOpeningLeaf
                                    )}
                                    {seg.surah.number !== 1 && seg.surah.number !== 9 && (
                                      <div className={isOpeningLeaf ? 'py-2' : 'py-1'}>
                                        <BismillahCalligraphy
                                          className={
                                            isOpeningLeaf
                                              ? 'w-64 sm:w-80 h-14 text-[#0D3B2E] dark:text-[#E5C364] mx-auto'
                                              : undefined
                                          }
                                        />
                                      </div>
                                    )}
                                  </>
                                )}

                                <div
                                  dir="rtl"
                                  style={{
                                    fontFamily: unicodeFontStack,
                                    '--leaf-max': `${leafMaxPx}px`,
                                  } as React.CSSProperties}
                                  className={`${leafFontSizeClass} font-quran text-[#0D3B2E] dark:text-[#FBF8F1] leading-[2.05] ${
                                    leafPage <= 2 ? 'text-center' : 'text-right'
                                  }`}
                                >
                                  {seg.ayahs.map((ayah) => {
                                    const rawText = segScriptMap?.[ayah.n] || ayah.t;
                                    const displayText = stripLeadingBasmalah(
                                      seg.surah.number,
                                      ayah.n,
                                      rawText
                                    );
                                    const verseKey = `${seg.surah.number}:${ayah.n}`;
                                    const isLiveActive = Boolean(
                                      isAnyPlayingSelectedReciter &&
                                        seg.surah.number === liveTrackedSurahNum &&
                                        liveTrackedAyah === ayah.n
                                    );
                                    const isUserSelected =
                                      seg.surah.number === activeSurah.number &&
                                      selectedAyah === ayah.n;
                                    const isBookmarked =
                                      settings.khatmahBookmark?.surah === seg.surah.number &&
                                      settings.khatmahBookmark?.ayah === ayah.n;

                                    const onActivateAyah = (e?: React.SyntheticEvent) => {
                                      e?.stopPropagation();
                                      if (readingMode === 'audio') {
                                        void playSurahAtAyah(seg.surah, ayah.n);
                                      } else {
                                        setActiveSurahNum(seg.surah.number);
                                        setSelectedAyah(ayah.n);
                                        setHudOpen(true);
                                      }
                                    };

                                    return (
                                      <React.Fragment key={ayah.g}>
                                        <span
                                          ref={(el) => {
                                            ayahElRefs.current[verseKey] = el;
                                          }}
                                          role="button"
                                          tabIndex={0}
                                          data-surah={seg.surah.number}
                                          data-ayah={ayah.n}
                                          data-live-ayah={isLiveActive ? 'true' : undefined}
                                          onClick={(e) => onActivateAyah(e)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              onActivateAyah(e);
                                            }
                                          }}
                                          aria-label={`Surah ${seg.surah.number} Ayah ${ayah.n}`}
                                          style={{boxDecorationBreak: 'clone'}}
                                          className={`inline rounded px-0.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37] ${
                                            isLiveActive
                                              ? 'bg-[#D4AF37]/18 dark:bg-[#D4AF37]/15 text-[#07231B] dark:text-white'
                                              : isUserSelected
                                              ? 'bg-[#0D3B2E]/10 dark:bg-white/12'
                                              : 'hover:bg-[#D4AF37]/15 dark:hover:bg-white/8'
                                          }`}
                                        >
                                          {renderAyahWithEndMedallion(
                                            displayText,
                                            ayah.n,
                                            isBookmarked,
                                            isLiveActive && activeTimeline?.hasWordTiming
                                              ? liveTrackedWordPos
                                              : undefined
                                          )}
                                        </span>{' '}
                                      </React.Fragment>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      </div>
                    </div>

                    {!isSpreadLeaf && (
                      <div className="pt-3 border-t border-[#D4AF37]/25 flex items-center justify-between gap-2 text-xs font-bold">
                        <button
                          type="button"
                          disabled={leafPage <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpToPage(leafPage - 1);
                          }}
                          className="px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#D4AF37]/35 bg-white/80 dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#E5C364] hover:border-[#D4AF37] disabled:opacity-40 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ChevronRight className="w-4 h-4" />
                          <span>{isAr ? 'السابقة' : 'Prev'}</span>
                        </button>

                        <span className="font-clock text-[#8A6518] dark:text-[#E5C364] whitespace-nowrap shrink-0">
                          — {toArabicIndic(leafPage)} / {toArabicIndic(604)} —
                        </span>

                        <button
                          type="button"
                          disabled={leafPage >= 604}
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpToPage(leafPage + 1);
                          }}
                          className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] disabled:opacity-40 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>{isAr ? 'التالية' : 'Next'}</span>
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </article>
                );
              };

              if (effectiveLayoutMode === 'mushaf_spread') {
                const spread = getSpreadPagePair(activePage);
                return (
                  <div className="mushaf-spread-wrap w-full mx-auto flex-1 flex flex-col justify-between gap-1.5">
                    <div
                      dir="rtl"
                      data-testid="mushaf-spread-container"
                      className="desktop-mushaf-spread mushaf-spine-spread rounded-2xl p-1 sm:p-1.5 grid grid-cols-2 gap-2 lg:gap-3 items-stretch w-full flex-1"
                    >
                      <div className="min-w-0 flex">{renderMushafLeaf(spread.rightPage, true)}</div>
                      {spread.leftPage ? (
                        <div className="min-w-0 flex">{renderMushafLeaf(spread.leftPage, true)}</div>
                      ) : (
                        <div className="flex items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#FDF9EE]/60 dark:bg-[#08241C]/60 p-8 text-xs font-bold text-[#8A6518] dark:text-[#E5C364]">
                          {isAr ? 'ختم المصحف الشريف' : 'End of Mushaf'}
                        </div>
                      )}
                    </div>

                    <div className="w-full rounded-xl bg-[#FAF6EC]/90 dark:bg-[#0D3227]/90 border border-[#D4AF37]/30 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                      <button
                        type="button"
                        disabled={spread.rightPage <= 1}
                        onClick={() => jumpToPage(Math.max(1, spread.rightPage - 2))}
                        className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/35 bg-white/80 dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:border-[#D4AF37] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                        <span>{isAr ? 'الوجه السابق' : 'Previous Spread'}</span>
                      </button>

                      <div className="flex items-center gap-3">
                        <span className="font-clock text-[#8A6518] dark:text-[#E5C364]">
                          {isAr
                            ? `الوجه ${toArabicIndic(spread.spreadNumber)} / ${toArabicIndic(302)} · الصفحتان ${toArabicIndic(spread.rightPage)}${spread.leftPage ? ` – ${toArabicIndic(spread.leftPage)}` : ''}`
                            : `Spread ${spread.spreadNumber} / 302 · Pages ${spread.rightPage}${spread.leftPage ? `–${spread.leftPage}` : ''}`}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={spread.rightPage >= 603}
                        onClick={() => jumpToPage(Math.min(604, spread.rightPage + 2))}
                        className="px-3.5 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isAr ? 'الوجه التالي' : 'Next Spread'}</span>
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              return <div className="w-full">{renderMushafLeaf(activePage, false)}</div>;
            })()
          ) : (
            /* OPTIONAL FULL SURAH + TRANSLATION VIEW (Opened cleanly via Tafseer Sheet) */
            <div className="max-w-5xl w-full mx-auto space-y-4">
              <div
                onClick={() => setHudOpen((v) => !v)}
                className="mushaf-frame rounded-2xl bg-[#FDF9EE] dark:bg-[#08241C] p-5 sm:p-8 space-y-5 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF37]/25 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewMode('book');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'العودة إلى كتاب المصحف' : 'Back to Mushaf Book'}
                    </button>
                    {onExitQuran && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onExitQuran();
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4AF37]/45 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] cursor-pointer"
                      >
                        <Home className="w-3.5 h-3.5" />
                        <span>{isAr ? 'الرئيسية' : 'Home'}</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="mushaf-hud-toggle"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHudOpen((v) => !v);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/35 text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-1 cursor-pointer"
                  >
                    <Menu className="w-3.5 h-3.5" />
                    <span>{isAr ? 'القائمة' : 'Menu'}</span>
                  </button>
                </div>

                <div className="space-y-2 text-center border-b border-[#D4AF37]/25 pb-5">
                  {renderCalligraphicSurahBanner(activeSurah.number, activeSurah.name)}
                  {activeSurah.number !== 1 && activeSurah.number !== 9 && (
                    <div className="py-1">
                      <BismillahCalligraphy />
                    </div>
                  )}
                  {(loadingScript || loadingEdition) && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6518] dark:text-[#E5C364] pt-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {isAr ? 'جارٍ تحميل التفسير والترجمة...' : 'Loading script & edition...'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-[#D4AF37]/20">
                  {activeSurah.ayahs.map((ayah) => {
                    const scriptVerseText =
                      activeScript && activeScript.source !== 'local'
                        ? scriptVersesByKey[`${activeScript.id}:${activeSurah.number}`]?.[ayah.n] ||
                          ayah.t
                        : ayah.t;
                    const displayText = stripLeadingBasmalah(
                      activeSurah.number,
                      ayah.n,
                      scriptVerseText
                    );
                    const isLiveActive = Boolean(
                      isCurrentSurahAudioLoaded && liveTrackedAyah === ayah.n
                    );
                    const isUserSelected = selectedAyah === ayah.n;
                    const isBookmarked =
                      settings.khatmahBookmark?.surah === activeSurah.number &&
                      settings.khatmahBookmark?.ayah === ayah.n;
                    const primaryTranslation =
                      activeEdition && activeEdition.source !== 'local'
                        ? editionVersesByKey[`${activeEdition.id}:${activeSurah.number}`]?.[
                            ayah.n
                          ] || ''
                        : translationsEn[`${activeSurah.number}:${ayah.n}`] || '';
                    const secondaryTranslit = activeTranslitEdition
                      ? editionVersesByKey[`${activeTranslitEdition.id}:${activeSurah.number}`]?.[
                          ayah.n
                        ] || ''
                      : '';
                    const sajdaInfo = quranInfo?.sajdas[`${activeSurah.number}:${ayah.n}`];

                    return (
                      <article
                        key={ayah.g}
                        ref={(el) => {
                          ayahElRefs.current[`surah:${ayah.n}`] = el;
                          ayahElRefs.current[`${activeSurah.number}:${ayah.n}`] = el;
                        }}
                        data-surah={activeSurah.number}
                        data-ayah={ayah.n}
                        data-live-ayah={isLiveActive ? 'true' : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (readingMode === 'audio') {
                            void playSurahAtAyah(activeSurah, ayah.n);
                          } else {
                            setSelectedAyah(ayah.n);
                            setHudOpen(true);
                          }
                        }}
                        className={`py-5 px-3 sm:px-5 rounded-xl transition-colors space-y-3 cursor-pointer ${
                          isLiveActive
                            ? 'bg-[#D4AF37]/16 dark:bg-[#D4AF37]/14 ring-1 ring-[#D4AF37]/70'
                            : isUserSelected
                            ? 'bg-[#0D3B2E]/8 dark:bg-white/5'
                            : 'hover:bg-[#EFE7D4]/50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-clock font-bold px-2.5 py-1 rounded-lg bg-[#0D3B2E] text-[#E5C364] border border-[#D4AF37]/35">
                              {activeSurah.number}:{ayah.n}
                            </span>
                            {sajdaInfo && (
                              <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#8A6518] dark:text-[#E5C364] text-[11px] font-bold">
                                ۩ {sajdaInfo.obligatory ? 'سجدة واجبة' : 'سجدة مستحبة'}
                              </span>
                            )}
                          </div>
                          {readingMode === 'audio' && activeAyahReciter && onPlayCardAudio && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const ayahUrl = buildAyahAudioUrlFromTemplate(
                                  activeAyahReciter,
                                  activeSurah.number,
                                  ayah.n
                                );
                                onPlayCardAudio(
                                  ayahUrl,
                                  `${activeSurah.name} · الآية ${ayah.n}`,
                                  ayah.t
                                );
                              }}
                              className="px-2 py-1 rounded-lg border border-[#D4AF37]/45 text-[#0D3B2E] dark:text-[#E5C364] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{isAr ? 'تلاوة الآية' : 'Ayah'}</span>
                            </button>
                          )}
                        </div>

                        <p
                          dir="rtl"
                          style={{
                            fontSize: `${settings.quranFontSize}px`,
                            fontFamily: unicodeFontStack,
                          }}
                          className="font-quran text-[#0D3B2E] dark:text-[#FBF8F1] leading-[2.3] text-right"
                        >
                          {renderAyahWithEndMedallion(
                            displayText,
                            ayah.n,
                            isBookmarked,
                            isLiveActive && activeTimeline?.hasWordTiming
                              ? liveTrackedWordPos
                              : undefined
                          )}
                        </p>

                        {secondaryTranslit && secondaryTranslit !== primaryTranslation && (
                          <p dir="ltr" className="text-xs italic text-[#8A6518] dark:text-[#E5C364]">
                            {secondaryTranslit}
                          </p>
                        )}

                        {primaryTranslation && (
                          <p
                            dir={activeEdition?.direction === 'rtl' ? 'rtl' : 'ltr'}
                            className={`text-sm sm:text-base text-[#0D3B2E]/85 dark:text-[#FBF8F1]/85 leading-relaxed ${
                              activeEdition?.direction === 'rtl' ? 'font-adhkar text-right' : 'text-left'
                            }`}
                          >
                            {primaryTranslation}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Unused reference check prevention for groupAyahsByMushafPage */}
          {surahMushafPages.length < 0 && <div />}
        </>
      )}

      {/* TAP-TO-REVEAL FLOATING BOTTOM ACTION DOCK */}
      {hudOpen && (
        <nav
          dir={isAr ? 'rtl' : 'ltr'}
          data-testid="mushaf-hud-bottom"
          aria-label={isAr ? 'شريط أدوات المصحف' : 'Mushaf Tools Dock'}
          className="fixed bottom-0 inset-x-0 z-40 bg-[#07231B]/95 backdrop-blur-md border-t border-[#D4AF37]/45 text-[#FBF8F1] shadow-2xl px-2 sm:px-4 py-2"
        >
          <div className="max-w-5xl mx-auto grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {(
              [
                {id: 'surahs', labelAr: 'الفهرس', labelEn: 'Surahs', Icon: HUD_BAR_ICONS.List},
                {id: 'juz', labelAr: 'الأجزاء', labelEn: 'Juz', Icon: HUD_BAR_ICONS.Layers},
                {id: 'pages', labelAr: 'الصفحات', labelEn: 'Pages', Icon: HUD_BAR_ICONS.ScrollText},
                {id: 'tafseer', labelAr: 'التفسير واللغات', labelEn: 'Tafseer', Icon: Languages},
                {id: 'reciters', labelAr: 'القراء والتلاوة', labelEn: 'Reciters', Icon: Headphones},
                {id: 'search', labelAr: 'الآيات والبحث', labelEn: 'Search', Icon: HUD_BAR_ICONS.Search},
                {id: 'appearance', labelAr: 'الخط والرواية', labelEn: 'Riwayat', Icon: Sliders},
                {id: 'more', labelAr: 'المزيد', labelEn: 'More', Icon: HUD_BAR_ICONS.Compass},
              ] as const
            ).map(({id, labelAr, labelEn, Icon}) => {
              const isSelected = activeSheet === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSheet((prev) => (prev === id ? 'none' : id))}
                  className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] sm:text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#07231B]'
                      : 'text-[#FBF8F1]/90 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-full">{isAr ? labelAr : labelEn}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* MODAL / DRAWER SHEETS REVEALED FROM HUD */}
      <MushafHudSheets
        activeSheet={activeSheet}
        onCloseSheet={() => setActiveSheet('none')}
        onCloseAllHud={() => {
          setActiveSheet('none');
          setHudOpen(false);
        }}
        settings={settings}
        labels={labels}
        surahs={surahs}
        activeSurah={activeSurah}
        activePage={activePage}
        visiblePages={visiblePages}
        selectedAyah={selectedAyah}
        onJumpToSurah={jumpToSurah}
        onJumpToPage={jumpToPage}
        surahQuery={surahQuery}
        onChangeSurahQuery={setSurahQuery}
        filteredSurahs={filteredSurahs}
        juzSchedule={juzSchedule}
        pageJumpInput={pageJumpInput}
        onChangePageJumpInput={setPageJumpInput}
        ayahSearchQuery={ayahSearchQuery}
        onChangeAyahSearchQuery={setAyahSearchQuery}
        globalAyahMatches={globalAyahMatches}
        fontStyle={fontStyle}
        onSelectBuiltinFontStyle={setFontStyle}
        quranCatalog={quranCatalog}
        activeScript={activeScript}
        activeFontItem={activeFontItem}
        onUpdateSettings={onUpdateSettings}
        activeEdition={activeEdition}
        activeTranslitEdition={activeTranslitEdition}
        editionFilter={editionFilter}
        onChangeEditionFilter={setEditionFilter}
        editionQuery={editionQuery}
        onChangeEditionQuery={setEditionQuery}
        filteredEditions={filteredEditions}
        editionVersesByKey={editionVersesByKey}
        translationsEn={translationsEn}
        loadingEdition={loadingEdition}
        editionError={editionError}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        readingMode={readingMode}
        onSwitchReadingMode={handleSwitchReadingMode}
        reciters={reciters}
        filteredReciters={filteredReciters}
        totalMoshafsCount={totalMoshafsCount}
        selectedReciter={selectedReciter}
        selectedMoshaf={selectedMoshaf}
        loadedAudioSurah={loadedAudioSurah}
        isAnyPlayingSelectedReciter={isAnyPlayingSelectedReciter}
        isAudioPlaying={isAudioPlaying}
        audioCurrentTime={audioCurrentTime}
        audioDuration={audioDuration}
        loadingTimeline={loadingTimeline}
        activeTimeline={activeTimeline}
        syncModeBadgeLabel={syncModeBadgeLabel}
        liveTrackedAyah={liveTrackedAyah}
        repeatMode={repeatMode}
        onChangeRepeatMode={setRepeatMode}
        repeatRangeStart={repeatRangeStart}
        onChangeRepeatRangeStart={setRepeatRangeStart}
        repeatRangeEnd={repeatRangeEnd}
        onChangeRepeatRangeEnd={setRepeatRangeEnd}
        onSelectReciterPreservingVerse={handleSelectReciterPreservingVerse}
        onPlaySurahAtAyah={(s, a) => void playSurahAtAyah(s, a)}
        onPlaySurah={(s, sec) => void handlePlaySurah(s, sec)}
        onToggleGlobalAudio={onToggleGlobalAudio}
        onStopAudio={onStopAudio}
        onSeekAudio={onSeekAudio}
        onStepVerse={handleStepVerse}
        onStepSurah={handleStepSurah}
        reciterDrawerTab={reciterDrawerTab}
        onChangeReciterDrawerTab={setReciterDrawerTab}
        reciterSyncFilter={reciterSyncFilter}
        onChangeReciterSyncFilter={setReciterSyncFilter}
        reciterQuery={reciterQuery}
        onChangeReciterQuery={setReciterQuery}
        ayahReciterQuery={ayahReciterQuery}
        onChangeAyahReciterQuery={setAyahReciterQuery}
        filteredAyahReciters={filteredAyahReciters}
        activeAyahReciter={activeAyahReciter}
        showAddReciter={showAddReciter}
        onToggleShowAddReciter={() => {
          setShowAddReciter((v) => !v);
          setCustomReciterError(null);
        }}
        customReciterNameAr={customReciterNameAr}
        onChangeCustomReciterNameAr={setCustomReciterNameAr}
        customReciterNameEn={customReciterNameEn}
        onChangeCustomReciterNameEn={setCustomReciterNameEn}
        customMoshafName={customMoshafName}
        onChangeCustomMoshafName={setCustomMoshafName}
        customServerUrl={customServerUrl}
        onChangeCustomServerUrl={setCustomServerUrl}
        customReciterError={customReciterError}
        onAddCustomReciter={handleAddCustomReciter}
        onDeleteCustomReciter={handleDeleteCustomReciter}
        syncingReciters={syncingReciters}
        onSyncOnlineReciters={() => void handleSyncOnlineReciters()}
        reciterSyncNotice={reciterSyncNotice}
        cachedKeys={cachedKeys}
        downloadingKey={downloadingKey}
        batchProgress={batchProgress}
        downloadError={downloadError}
        onDownloadSurah={(s) => void handleDownloadSurah(s)}
        onBatchDownloadShortSurahs={() => void handleBatchDownloadShortSurahs()}
        moreTab={moreTab}
        onChangeMoreTab={setMoreTab}
        activeBitaqah={activeBitaqah}
        onPlayCardAudio={onPlayCardAudio}
        arabicTafseerId={arabicTafseerId}
        onChangeArabicTafseerId={setArabicTafseerId}
        quranInfo={quranInfo}
      />
    </div>
  );
};
