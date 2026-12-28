import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  Calendar,
  Headphones,
  Moon,
  Sun,
  Tv,
  Volume2,
} from 'lucide-react';
import {AdhkarView} from './components/AdhkarView';
import {CalendarView} from './components/CalendarView';
import {DashboardView} from './components/DashboardView';
import {GlobalAudioBar} from './components/GlobalAudioBar';
import {IslamicLibraryView} from './components/IslamicLibraryView';
import {OfflineBanner} from './components/PWAInstallButton';
import {PrayerAdhanView} from './components/PrayerAdhanView';
import {QuranView} from './components/QuranView';
import {SettingsAdminView} from './components/SettingsAdminView';
import {Sidebar} from './components/Sidebar';
import {TasbeehAudioView} from './components/TasbeehAudioView';
import {TVDisplayView} from './components/TVDisplayView';
import {AUTHENTIC_ADHKAR} from './data/adhkarData';
import {
  ADHKAR_PLAYBACK_RATES,
  ADHKAR_RECITERS,
  buildResolvedSequentialAdhkarQueue,
  clampAdhkarVolume,
  DEFAULT_ADHKAR_RECITER_ID,
  DEFAULT_QURANIC_DUA_RECITER_ID,
  getGeneralAdhkarReciter,
  getQuranicDuaReciter,
  isQuranicDuaItem,
  resolveAdhkarAudio,
  type AdhkarChapterAudioMap,
  type AdhkarReciterMapsById,
} from './data/adhkarReciters';
import {
  IQAMAH_CALLERS,
  ISTIGHFAR_SALAWAT_AUDIO_URL,
  MUEZZINS,
} from './data/audioCatalog';
import {DEFAULT_ISLAMIC_EVENTS} from './data/islamicEvents';
import type {
  AdminAuditEntry,
  AppSettings,
  AppTab,
  AudioPlaybackState,
  DhikrItem,
  HisnRawEntry,
  IqamahCallerItem,
  IslamicEvent,
  MuezzinItem,
  PrayerName,
  PrayerNotificationSoundId,
  QuranSurah,
  ReciterItem,
  TakbeerPreset,
  TasbeehPhraseItem,
  UserAudioTrack,
} from './types';
import {
  markAudioPlaybackStarted,
  markAudioPlayRequested,
  prefetchAudioUrls,
  resolveFastAudioUrl,
} from './utils/adhkarAudioEngine';
import {
  getAyahRecitationAudioUrl,
  getPresetAudioUrl,
  normalizeNotificationSoundId,
  playNotificationPresetSound,
  stopAudioClip,
} from './utils/audioSynth';
import {getLabels, getLanguageMeta} from './utils/i18n';
import {getAppBackground} from './utils/backgrounds';
import {mapHisnJsonToDhikrItems, mergeFullAdhkarCatalog} from './utils/islamicDatasets';
import {
  deleteUserAudioTrack,
  getUserAudioBlob,
  listUserAudioTracks,
  saveUserAudioTrack,
} from './utils/offlineDb';
import {ensureSurahNamesFontLoaded, loadQpcPageFont} from './utils/qpcMushaf';
import {useDeviceLayout} from './utils/useDeviceLayout';
import {
  buildAutoDetectedLocation,
  calculatePrayerSchedule,
  evaluateDuePrayerAlert,
  inferLocationFromTimezone,
  WORLD_CITIES,
} from './utils/prayerEngine';
import {selectAyahOfTheDay, selectRotatingDhikr} from './utils/tvDhikr';

const STORAGE_SETTINGS_KEY = 'hisn_al_waqt_settings_v1';
const STORAGE_FAVORITES_KEY = 'hisn_al_waqt_fav_dhikr_v1';
const STORAGE_ADHKAR_KEY = 'hisn_al_waqt_adhkar_v1';
const STORAGE_EVENTS_KEY = 'hisn_al_waqt_events_v1';
const STORAGE_AUDIT_KEY = 'hisn_al_waqt_audit_v1';

const ISTIGHFAR_SALAWAT_FULL_AR =
  'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ، اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ';

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'light',
  backgroundId: 'makkah',
  widgetOpacity: 95,
  clock24h: false,
  quranFontSize: 28,
  adhkarFontSize: 22,
  autoNextSurah: true,
  remindersEnabled: true,
  istighfarIntervalMinutes: 30,
  preAdhanMinutes: 10,
  prayerAdhanEnabled: {fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true},
  prayerAdvanceMinutes: {fajr: 15, dhuhr: 10, asr: 10, maghrib: 10, isha: 10},
  prayerNotificationSound: {
    fajr: 'default_muezzin',
    dhuhr: 'default_muezzin',
    asr: 'default_muezzin',
    maghrib: 'default_muezzin',
    isha: 'default_muezzin',
  },
  prayerIqamahSound: {
    fajr: 'iqamah:iqamah_hadrawi',
    dhuhr: 'iqamah:iqamah_hadrawi',
    asr: 'iqamah:iqamah_hadrawi',
    maghrib: 'iqamah:iqamah_hadrawi',
    isha: 'iqamah:iqamah_hadrawi',
  },
  reminderDhikrIds: ['morning-1', 'general-6'],
  morningEveningReminder: true,
  occasionsReminder: true,
  iqamahMinutes: {fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15},
  location: WORLD_CITIES[0],
  method: 'UmmAlQura',
  madhab: 'shafi',
  offsets: {fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0},
  selectedMuezzinId: MUEZZINS[0].id,
  selectedIqamahId: IQAMAH_CALLERS[0].id,
  selectedReciterId: 123,
  selectedMoshafId: 123,
  selectedAdhkarReciterId: DEFAULT_ADHKAR_RECITER_ID,
  selectedQuranicDuaReciterId: DEFAULT_QURANIC_DUA_RECITER_ID,
  adhkarAudioVolume: 0.85,
  adhkarAudioMuted: false,
  adhkarAudioRate: 1,
  tvAutoSpeak: false,
  tvLowInteractionMode: false,
  khatmahBookmark: null,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mergeAdhkarCatalog(stored: DhikrItem[]): DhikrItem[] {
  const byId = new Map<string, DhikrItem>();
  for (const item of AUTHENTIC_ADHKAR) {
    byId.set(item.id, item);
  }
  for (const item of stored) {
    if (item && item.id) {
      const fresh = byId.get(item.id);
      byId.set(
        item.id,
        fresh
          ? {
              ...item,
              audioUrl: item.audioUrl || fresh.audioUrl,
              chapterId: item.chapterId ?? fresh.chapterId,
            }
          : item
      );
    }
  }
  return Array.from(byId.values());
}

function isAllowedLocationId(id: string | undefined): boolean {
  if (!id) return false;
  return (
    id === 'makkah' ||
    id === 'madinah' ||
    id === 'gps-current' ||
    id === 'auto-tz' ||
    id.startsWith('custom-')
  );
}

function mergeAppSettings(base: AppSettings, partial: Partial<AppSettings>): AppSettings {
  const safeLocation =
    partial.location && isAllowedLocationId(partial.location.id)
      ? partial.location
      : base.location;
  const safeMethod =
    partial.location && !isAllowedLocationId(partial.location.id)
      ? base.location.defaultMethod
      : partial.method ?? base.method;

  const normalizePrayerSounds = (
    raw: Partial<Record<PrayerName, PrayerNotificationSoundId>> | undefined,
    defaults: Record<PrayerName, PrayerNotificationSoundId>,
    fallback: PrayerNotificationSoundId
  ): Record<PrayerName, PrayerNotificationSoundId> => {
    const out = {...defaults};
    (Object.keys(out) as PrayerName[]).forEach((p) => {
      const candidate = raw?.[p] ?? out[p];
      out[p] = normalizeNotificationSoundId(candidate, fallback);
    });
    return out;
  };

  const safeSelectedIqamahId =
    partial.selectedIqamahId && partial.selectedIqamahId !== 'iqamah_haramain'
      ? partial.selectedIqamahId
      : base.selectedIqamahId;

  const prevAdhkarReciter = partial.selectedAdhkarReciterId
    ? ADHKAR_RECITERS.find((r) => r.id === partial.selectedAdhkarReciterId)
    : undefined;

  const safeAdhkarReciterId =
    prevAdhkarReciter && prevAdhkarReciter.mode !== 'quranic_reciter'
      ? prevAdhkarReciter.id
      : base.selectedAdhkarReciterId || DEFAULT_ADHKAR_RECITER_ID;

  const prevQuranicReciter = partial.selectedQuranicDuaReciterId
    ? ADHKAR_RECITERS.find((r) => r.id === partial.selectedQuranicDuaReciterId)
    : undefined;

  const safeQuranicDuaReciterId =
    prevQuranicReciter && prevQuranicReciter.mode === 'quranic_reciter'
      ? prevQuranicReciter.id
      : prevAdhkarReciter && prevAdhkarReciter.mode === 'quranic_reciter'
      ? prevAdhkarReciter.id
      : base.selectedQuranicDuaReciterId || DEFAULT_QURANIC_DUA_RECITER_ID;

  const safeAdhkarVolume =
    typeof partial.adhkarAudioVolume === 'number'
      ? clampAdhkarVolume(partial.adhkarAudioVolume)
      : base.adhkarAudioVolume ?? 0.85;

  const safeAdhkarMuted =
    typeof partial.adhkarAudioMuted === 'boolean'
      ? partial.adhkarAudioMuted
      : base.adhkarAudioMuted ?? false;

  const safeAdhkarRate =
    partial.adhkarAudioRate && ADHKAR_PLAYBACK_RATES.includes(partial.adhkarAudioRate)
      ? partial.adhkarAudioRate
      : base.adhkarAudioRate ?? 1;

  return {
    ...base,
    ...partial,
    selectedIqamahId: safeSelectedIqamahId,
    selectedAdhkarReciterId: safeAdhkarReciterId,
    selectedQuranicDuaReciterId: safeQuranicDuaReciterId,
    adhkarAudioVolume: safeAdhkarVolume,
    adhkarAudioMuted: safeAdhkarMuted,
    adhkarAudioRate: safeAdhkarRate,
    location: safeLocation,
    method: safeMethod,
    prayerAdhanEnabled: {
      ...base.prayerAdhanEnabled,
      ...(partial.prayerAdhanEnabled || {}),
    },
    prayerAdvanceMinutes: {
      ...base.prayerAdvanceMinutes,
      ...(partial.prayerAdvanceMinutes || {}),
    },
    prayerNotificationSound: normalizePrayerSounds(
      partial.prayerNotificationSound,
      base.prayerNotificationSound,
      'default_muezzin'
    ),
    prayerIqamahSound: normalizePrayerSounds(
      partial.prayerIqamahSound,
      base.prayerIqamahSound,
      'iqamah:iqamah_hadrawi'
    ),
    reminderDhikrIds: Array.isArray(partial.reminderDhikrIds)
      ? partial.reminderDhikrIds
      : base.reminderDhikrIds,
    iqamahMinutes: {
      ...base.iqamahMinutes,
      ...(partial.iqamahMinutes || {}),
    },
    offsets: {
      ...base.offsets,
      ...(partial.offsets || {}),
    },
  };
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() =>
    mergeAppSettings(DEFAULT_SETTINGS, loadJson<Partial<AppSettings>>(STORAGE_SETTINGS_KEY, {}))
  );
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [quranJump, setQuranJump] = useState<{
    surah?: number;
    ayah?: number;
    openReciters?: boolean;
  }>({});
  const [now, setNow] = useState<Date>(() => new Date());
  const [favoriteDhikrIds, setFavoriteDhikrIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_FAVORITES_KEY, ['morning-1', 'quranic-1'])
  );
  const [adhkarList, setAdhkarList] = useState<DhikrItem[]>(() =>
    mergeAdhkarCatalog(loadJson<DhikrItem[]>(STORAGE_ADHKAR_KEY, AUTHENTIC_ADHKAR)).filter(
      (item) => !item.id.startsWith('hisn-')
    )
  );
  const [hisnAdhkar, setHisnAdhkar] = useState<DhikrItem[]>([]);
  const [adhkarOrgExtra, setAdhkarOrgExtra] = useState<DhikrItem[]>([]);
  const [adhkarReciterMaps, setAdhkarReciterMaps] = useState<AdhkarReciterMapsById>({});
  const fullAdhkarCatalog = useMemo(
    () => mergeFullAdhkarCatalog(mergeFullAdhkarCatalog(adhkarList, hisnAdhkar), adhkarOrgExtra),
    [adhkarList, hisnAdhkar, adhkarOrgExtra]
  );
  const [eventsList, setEventsList] = useState<IslamicEvent[]>(() =>
    loadJson<IslamicEvent[]>(STORAGE_EVENTS_KEY, DEFAULT_ISLAMIC_EVENTS)
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>(() =>
    loadJson<AdminAuditEntry[]>(STORAGE_AUDIT_KEY, [
      {
        id: 'audit-init',
        timestamp: new Date().toISOString(),
        actor: 'System',
        action: 'VERIFY_CANONICAL_QURAN',
        target: 'quran-uthmani',
        details: 'Verified 114 Surahs and 6,236 Ayat locked for read-only integrity.',
      },
    ])
  );
  const [userTracks, setUserTracks] = useState<UserAudioTrack[]>([]);
  const [audioState, setAudioState] = useState<AudioPlaybackState | null>(null);
  const [sequentialQueue, setSequentialQueue] = useState<{
    kind: 'adhkar' | 'tasbeeh';
    items: Array<{
      id: string;
      title: string;
      subtitle: string;
      audioUrl: string;
      source: string;
    }>;
    index: number;
    loop: boolean;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const {
    isMobile,
    isMobileLandscape,
    isTablet,
    useSinglePageMushaf,
    canShowSpread,
    useAutoHideAudio,
    prefersReducedMotion,
  } = useDeviceLayout();
  const [mobileAudioVisible, setMobileAudioVisible] = useState(true);
  const mobileAudioHoldRef = useRef(false);
  const mobileAudioHideTimerRef = useRef<number | null>(null);
  const playbackRequestIdRef = useRef(0);
  const lastRequestedAudioRef = useRef<{state: AudioPlaybackState; startAtSec?: number} | null>(
    null
  );

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const quranStepVerseRef = useRef<((delta: 1 | -1) => void) | null>(null);
  const quranStepSurahRef = useRef<((delta: 1 | -1) => void) | null>(null);
  const quranEndedRef = useRef<(() => void) | null>(null);
  const sequentialQueueRef = useRef(sequentialQueue);
  sequentialQueueRef.current = sequentialQueue;
  const startTrackPlaybackRef = useRef<
    ((nextState: AudioPlaybackState, startAtSec?: number) => void) | null
  >(null);
  const audioMetaRef = useRef({
    volume: settings.adhkarAudioVolume ?? 0.85,
    muted: settings.adhkarAudioMuted ?? false,
    playbackRate: (settings.adhkarAudioRate ?? 1) as 0.75 | 1 | 1.25 | 1.5,
  });
  audioMetaRef.current = {
    volume: audioState?.volume ?? settings.adhkarAudioVolume ?? 0.85,
    muted: audioState?.muted ?? settings.adhkarAudioMuted ?? false,
    playbackRate: audioState?.playbackRate ?? settings.adhkarAudioRate ?? 1,
  };
  const firedAlertsRef = useRef<Set<string>>(new Set());
  const reminderCycleRef = useRef<number>(0);

  const clearMobileAudioTimer = useCallback(() => {
    if (mobileAudioHideTimerRef.current !== null) {
      window.clearTimeout(mobileAudioHideTimerRef.current);
      mobileAudioHideTimerRef.current = null;
    }
  }, []);

  const scheduleMobileAudioAutoHide = useCallback(() => {
    clearMobileAudioTimer();
    if (!useAutoHideAudio || prefersReducedMotion || mobileAudioHoldRef.current) return;
    mobileAudioHideTimerRef.current = window.setTimeout(() => {
      if (!mobileAudioHoldRef.current) {
        setMobileAudioVisible(false);
      }
    }, 4000);
  }, [clearMobileAudioTimer, useAutoHideAudio, prefersReducedMotion]);

  const handleRevealMobileAudio = useCallback(() => {
    setMobileAudioVisible(true);
    scheduleMobileAudioAutoHide();
  }, [scheduleMobileAudioAutoHide]);

  const handleMobileAudioHoldChange = useCallback(
    (holding: boolean) => {
      mobileAudioHoldRef.current = holding;
      if (holding) {
        clearMobileAudioTimer();
      } else {
        scheduleMobileAudioAutoHide();
      }
    },
    [clearMobileAudioTimer, scheduleMobileAudioAutoHide]
  );

  // Clean up timer and keep visible when paused or on error/loading or reduced motion
  useEffect(() => {
    if (!audioState) {
      clearMobileAudioTimer();
      setMobileAudioVisible(true);
      return;
    }
    if (!useAutoHideAudio || prefersReducedMotion || !audioState.isPlaying || audioState.error) {
      clearMobileAudioTimer();
      setMobileAudioVisible(true);
      return;
    }
    if (mobileAudioVisible) {
      scheduleMobileAudioAutoHide();
    }
    return () => clearMobileAudioTimer();
  }, [
    audioState?.id,
    audioState?.isPlaying,
    audioState?.error,
    useAutoHideAudio,
    prefersReducedMotion,
    mobileAudioVisible,
    clearMobileAudioTimer,
    scheduleMobileAudioAutoHide,
  ]);

  // Sync language direction, lang attribute, and dark mode class
  const langMeta = getLanguageMeta(settings.language);
  const labels = useMemo(() => getLabels(settings.language), [settings.language]);

  useEffect(() => {
    document.documentElement.dir = langMeta.dir;
    document.documentElement.lang = settings.language;
  }, [langMeta.dir, settings.language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  // Persist user data
  useEffect(() => {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(favoriteDhikrIds));
  }, [favoriteDhikrIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ADHKAR_KEY, JSON.stringify(adhkarList));
  }, [adhkarList]);

  useEffect(() => {
    localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(eventsList));
  }, [eventsList]);

  useEffect(() => {
    localStorage.setItem(STORAGE_AUDIT_KEY, JSON.stringify(auditLogs));
  }, [auditLogs]);

  // Load bundled Hisn al-Muslim 267-item Adhkar dataset & IndexedDB tracks
  useEffect(() => {
    listUserAudioTracks().then(setUserTracks).catch(() => {});
    fetch('/data/hisn-adhkar.json')
      .then((res) => res.json())
      .then((raw: HisnRawEntry[]) => {
        if (Array.isArray(raw)) {
          setHisnAdhkar(mapHisnJsonToDhikrItems(raw));
        }
      })
      .catch(() => {});
    fetch('/data/adhkar-org-extra.json')
      .then((res) => res.json())
      .then((extra: DhikrItem[]) => {
        if (Array.isArray(extra)) {
          setAdhkarOrgExtra(extra);
        }
      })
      .catch(() => {});

    // Dynamically load chapter audio maps for all registered chapter_map Adhkar reciters
    for (const reciter of ADHKAR_RECITERS) {
      if (reciter.mode === 'chapter_map' && reciter.mapUrl) {
        fetch(reciter.mapUrl)
          .then((res) => (res.ok ? res.json() : null))
          .then((mapData: AdhkarChapterAudioMap | null) => {
            if (mapData && mapData.chapters && typeof mapData.chapters === 'object') {
              setAdhkarReciterMaps((prev) => ({...prev, [reciter.id]: mapData}));
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // Keep live audio element & Adhkar playback state synced with persisted audio preferences
  useEffect(() => {
    const vol = clampAdhkarVolume(settings.adhkarAudioVolume ?? 0.85);
    const muted = Boolean(settings.adhkarAudioMuted);
    const rate = settings.adhkarAudioRate ?? 1;
    setAudioState((prev) => {
      if (!prev || prev.category !== 'adhkar') return prev;
      if (prev.volume === vol && prev.muted === muted && prev.playbackRate === rate) {
        return prev;
      }
      if (audioElRef.current) {
        audioElRef.current.volume = muted ? 0 : vol;
        audioElRef.current.playbackRate = rate;
      }
      return {...prev, volume: vol, muted, playbackRate: rate};
    });
  }, [settings.adhkarAudioVolume, settings.adhkarAudioMuted, settings.adhkarAudioRate]);

  // Live 1-second clock ticker
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Setup HTMLAudioElement listeners once
  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    audioElRef.current = el;

    const applyPendingSeek = () => {
      const target = pendingSeekRef.current;
      if (target !== null && Number.isFinite(el.duration) && el.duration > 0) {
        el.currentTime = Math.min(target, Math.max(0, el.duration - 0.1));
        pendingSeekRef.current = null;
      }
    };

    const syncDuration = () => {
      applyPendingSeek();
      setAudioState((prev) =>
        prev
          ? {...prev, currentTime: el.currentTime, duration: el.duration || prev.duration}
          : null
      );
    };
    const onEnded = () => {
      const q = sequentialQueueRef.current;
      if (q && q.items.length > 0 && startTrackPlaybackRef.current) {
        const nextIdx = q.index + 1;
        if (nextIdx < q.items.length || q.loop) {
          const targetIdx = nextIdx % q.items.length;
          const nextItem = q.items[targetIdx];
          setSequentialQueue({...q, index: targetIdx});
          startTrackPlaybackRef.current({
            id: `${q.kind}-seq-${nextItem.id}`,
            title: nextItem.title,
            subtitle: nextItem.subtitle,
            category: q.kind === 'tasbeeh' ? 'tasbeeh' : 'adhkar',
            src: nextItem.audioUrl,
            isPlaying: true,
            currentTime: 0,
            duration: 0,
            volume: audioMetaRef.current.volume,
            muted: audioMetaRef.current.muted,
            playbackRate: audioMetaRef.current.playbackRate,
            loop: false,
            isOfflineCached: nextItem.audioUrl.startsWith('/audio/'),
          });
          return;
        }
        setSequentialQueue(null);
      }
      if (quranEndedRef.current) {
        quranEndedRef.current();
        return;
      }
      setAudioState((prev) => (prev ? {...prev, isPlaying: false, currentTime: 0} : null));
    };
    const onPlaying = () => {
      markAudioPlaybackStarted();
      setAudioState((prev) => (prev ? {...prev, isLoading: false, error: undefined, isPlaying: true} : null));
    };
    const onWaiting = () => {
      setAudioState((prev) => (prev && prev.isPlaying ? {...prev, isLoading: true} : prev));
    };
    const onCanPlay = () => {
      applyPendingSeek();
      setAudioState((prev) => (prev && prev.isLoading ? {...prev, isLoading: false} : prev));
    };
    el.addEventListener('loadedmetadata', syncDuration);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('durationchange', syncDuration);
    el.addEventListener('timeupdate', syncDuration);
    el.addEventListener('ended', onEnded);
    return () => {
      el.pause();
      el.removeEventListener('loadedmetadata', syncDuration);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('durationchange', syncDuration);
      el.removeEventListener('timeupdate', syncDuration);
      el.removeEventListener('ended', onEnded);
    };
  }, []);

  // High-frequency 60ms sampling loop during active Quran playback for crisp word-by-word sync
  useEffect(() => {
    if (!audioState?.isPlaying || audioState.category !== 'quran') return;
    const id = window.setInterval(() => {
      const el = audioElRef.current;
      if (!el || el.paused) return;
      const cur = el.currentTime;
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      setAudioState((prev) => {
        if (!prev || !prev.isPlaying) return prev;
        if (Math.abs(prev.currentTime - cur) < 0.025 && (dur === 0 || prev.duration === dur)) {
          return prev;
        }
        return {...prev, currentTime: cur, duration: dur || prev.duration};
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [audioState?.isPlaying, audioState?.category]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 5000);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  }, []);

  const startTrackPlayback = useCallback(
    (nextState: AudioPlaybackState, startAtSec?: number) => {
      stopAudioClip();
      const el = audioElRef.current;
      if (!nextState.src || !el) {
        showToast(
          settings.language === 'ar'
            ? 'لا يتوفر ملف صوتي مرفق لهذا العنصر حالياً.'
            : 'No audio file is attached to this item.'
        );
        return;
      }

      const reqId = ++playbackRequestIdRef.current;
      lastRequestedAudioRef.current = {state: nextState, startAtSec};
      markAudioPlayRequested(nextState.src);
      setMobileAudioVisible(true);

      const handlePlaybackFailure = () => {
        if (playbackRequestIdRef.current !== reqId) return;
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const errMsg = offline
          ? settings.language === 'ar'
            ? 'لا يوجد اتصال بالإنترنت وهذا الملف غير محفوظ محلياً.'
            : 'Offline — this audio file is not cached locally.'
          : settings.language === 'ar'
          ? 'تعذّر تشغيل الصوت؛ تحقق من الاتصال وأعد المحاولة.'
          : 'Unable to play audio; check connection and retry.';
        setAudioState((cur) =>
          cur?.id === nextState.id ? {...cur, isPlaying: false, isLoading: false, error: errMsg} : cur
        );
        showToast(errMsg);
      };

      const seekTarget = startAtSec !== undefined && startAtSec > 0 ? startAtSec : null;

      // Show immediate responsive state while resolving cache or streaming
      setAudioState({
        ...nextState,
        isLoading: !nextState.isOfflineCached,
        error: undefined,
      });

      const playResolvedSrc = (playableUrl: string, cachedFlag: boolean) => {
        if (playbackRequestIdRef.current !== reqId) return;

        const isSameSource =
          el.src === playableUrl ||
          (playableUrl.startsWith('/') && el.src.endsWith(playableUrl));

        el.volume = nextState.muted ? 0 : nextState.volume;
        el.playbackRate = nextState.playbackRate;
        el.loop = nextState.loop;
        el.onerror = handlePlaybackFailure;

        if (isSameSource && el.readyState >= 1) {
          pendingSeekRef.current = null;
          el.currentTime = seekTarget ?? 0;
          if (el.paused) {
            el.play().catch(handlePlaybackFailure);
          } else {
            markAudioPlaybackStarted();
          }
          setAudioState({
            ...nextState,
            isOfflineCached: cachedFlag || nextState.isOfflineCached,
            isLoading: false,
            error: undefined,
            currentTime: seekTarget ?? 0,
            duration:
              Number.isFinite(el.duration) && el.duration > 0 ? el.duration : nextState.duration,
          });
          return;
        }

        el.pause();
        pendingSeekRef.current = seekTarget;
        el.src = playableUrl;
        el.preload = 'auto';
        el.play().catch(handlePlaybackFailure);
        setAudioState({
          ...nextState,
          isOfflineCached: cachedFlag || nextState.isOfflineCached,
          isLoading: !cachedFlag && !nextState.isOfflineCached,
          error: undefined,
        });
      };

      // Use instant fast cache lookup for adhkar/tasbeeh/external audio without blocking on network
      if (nextState.category === 'adhkar' || nextState.category === 'tasbeeh') {
        void resolveFastAudioUrl(nextState.src, {warmInBackground: true}).then(
          ({playableUrl, isCached}) => {
            playResolvedSrc(playableUrl, isCached);
          }
        );
      } else {
        playResolvedSrc(nextState.src, nextState.isOfflineCached);
      }
    },
    [settings.language, showToast]
  );
  startTrackPlaybackRef.current = startTrackPlayback;

  const handleRetryGlobalAudio = useCallback(() => {
    const last = lastRequestedAudioRef.current;
    if (last) {
      startTrackPlayback(last.state, last.startAtSec);
    }
  }, [startTrackPlayback]);

  // Background prefetch next 2 items whenever sequential queue advances
  useEffect(() => {
    if (!sequentialQueue || sequentialQueue.items.length === 0) return;
    const upcoming: string[] = [];
    for (let step = 1; step <= 2; step++) {
      const idx = sequentialQueue.index + step;
      if (idx < sequentialQueue.items.length) {
        upcoming.push(sequentialQueue.items[idx].audioUrl);
      } else if (sequentialQueue.loop && sequentialQueue.items.length > 0) {
        upcoming.push(sequentialQueue.items[idx % sequentialQueue.items.length].audioUrl);
      }
    }
    if (upcoming.length > 0) {
      prefetchAudioUrls(upcoming, 2);
    }
  }, [sequentialQueue]);

  const playIstighfarSalawatVoice = useCallback(() => {
    const label =
      settings.language === 'ar'
        ? 'تذكير: أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ · اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ'
        : 'Reminder: Astaghfirullah al-Azim wa atubu ilayh · Allahumma salli ala Muhammad';
    showToast(label);

    startTrackPlayback({
      id: `istighfar-salawat-${Date.now()}`,
      title:
        settings.language === 'ar'
          ? 'تذكير بالاستغفار والصلاة على النبي ﷺ'
          : 'Istighfar & Salawat Reminder',
      subtitle: ISTIGHFAR_SALAWAT_FULL_AR,
      category: 'adhkar',
      src: ISTIGHFAR_SALAWAT_AUDIO_URL,
      isPlaying: true,
      currentTime: 0,
      duration: 0,
      volume: audioState?.volume ?? 0.85,
      muted: audioState?.muted ?? false,
      playbackRate: 1,
      loop: false,
      isOfflineCached: true,
    });
  }, [audioState?.muted, audioState?.volume, settings.language, showToast, startTrackPlayback]);

  const playSelectedDhikrReminder = useCallback(() => {
    const reminderIds = settings.reminderDhikrIds || [];
    const reciterId = settings.selectedAdhkarReciterId;
    const quranicReciterId = settings.selectedQuranicDuaReciterId ?? DEFAULT_QURANIC_DUA_RECITER_ID;
    const pool = fullAdhkarCatalog.filter(
      (d) =>
        d.reviewed &&
        reminderIds.includes(d.id) &&
        Boolean(resolveAdhkarAudio(d, reciterId, adhkarReciterMaps, quranicReciterId))
    );
    const chosen =
      pool.length > 0
        ? pool[reminderCycleRef.current % pool.length]
        : fullAdhkarCatalog.find(
            (d) =>
              d.reviewed &&
              Boolean(resolveAdhkarAudio(d, reciterId, adhkarReciterMaps, quranicReciterId))
          );
    reminderCycleRef.current += 1;

    if (!chosen) {
      const reciter = getGeneralAdhkarReciter(reciterId);
      showToast(
        settings.language === 'ar'
          ? `التسجيل غير متوفر بصوت ${reciter.nameAr} للأذكار المفعلة.`
          : `No recording available by ${reciter.nameEn} for the selected reminders.`
      );
      return;
    }
    const resolved = resolveAdhkarAudio(chosen, reciterId, adhkarReciterMaps, quranicReciterId);
    if (!resolved) return;

    showToast(`${chosen.arabic}`);
    startTrackPlayback({
      id: `dhikr-reminder-${chosen.id}-${Date.now()}`,
      title:
        resolved.scope === 'chapter' && resolved.chapterTitle
          ? `${resolved.chapterTitle} · ${resolved.reciterNameAr}`
          : settings.language === 'ar'
          ? 'تذكير الأذكار الصوتي'
          : 'Adhkar Audio Reminder',
      subtitle:
        resolved.scope === 'chapter'
          ? `تسجيل الباب كاملاً · ${chosen.source}`
          : chosen.source,
      category: 'adhkar',
      src: resolved.url,
      isPlaying: true,
      currentTime: 0,
      duration: 0,
      volume: clampAdhkarVolume(settings.adhkarAudioVolume ?? 0.85),
      muted: Boolean(settings.adhkarAudioMuted),
      playbackRate: settings.adhkarAudioRate ?? 1,
      loop: false,
      isOfflineCached: resolved.url.startsWith('/audio/'),
    });
  }, [
    adhkarReciterMaps,
    fullAdhkarCatalog,
    settings.adhkarAudioMuted,
    settings.adhkarAudioRate,
    settings.adhkarAudioVolume,
    settings.language,
    settings.reminderDhikrIds,
    settings.selectedAdhkarReciterId,
    settings.selectedQuranicDuaReciterId,
    showToast,
    startTrackPlayback,
  ]);

  // Periodic Istighfar & Salawat + Custom Selected Adhkar Spoken Reminder
  useEffect(() => {
    if (!settings.remindersEnabled || settings.istighfarIntervalMinutes === 0) return;
    const ms = settings.istighfarIntervalMinutes * 60_000;
    let tickCount = 0;
    const id = window.setInterval(() => {
      tickCount += 1;
      if (tickCount % 2 === 0 && (settings.reminderDhikrIds?.length || 0) > 0) {
        playSelectedDhikrReminder();
      } else {
        playIstighfarSalawatVoice();
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [
    playIstighfarSalawatVoice,
    playSelectedDhikrReminder,
    settings.istighfarIntervalMinutes,
    settings.reminderDhikrIds,
    settings.remindersEnabled,
  ]);

  const prayers = useMemo(
    () =>
      calculatePrayerSchedule({
        now,
        location: settings.location,
        method: settings.method,
        madhab: settings.madhab,
        offsets: settings.offsets,
        clock24h: settings.clock24h,
        iqamahMinutes: settings.iqamahMinutes,
      }),
    [
      now,
      settings.location,
      settings.method,
      settings.madhab,
      settings.offsets,
      settings.clock24h,
      settings.iqamahMinutes,
    ]
  );

  const ayahOfTheDay = useMemo(
    () => selectAyahOfTheDay(now, settings.location.timezone),
    [now, settings.location.timezone]
  );

  const featuredDhikr = useMemo(() => {
    const rotating = selectRotatingDhikr(fullAdhkarCatalog, now, settings.location.timezone);
    const periodMatch = fullAdhkarCatalog.find(
      (d) =>
        d.reviewed &&
        ((rotating.period === 'morning' && d.category === 'morning') ||
          (rotating.period === 'evening' && d.category === 'evening') ||
          (rotating.period === 'night' && d.category === 'sleep') ||
          (rotating.period === 'daytime' && d.category === 'general_dua'))
    );
    return periodMatch || rotating.item;
  }, [fullAdhkarCatalog, now, settings.location.timezone]);

  const selectedMuezzin = useMemo(
    () => MUEZZINS.find((m) => m.id === settings.selectedMuezzinId) || MUEZZINS[0],
    [settings.selectedMuezzinId]
  );

  const selectedIqamah = useMemo(
    () => IQAMAH_CALLERS.find((c) => c.id === settings.selectedIqamahId) || IQAMAH_CALLERS[0],
    [settings.selectedIqamahId]
  );

  const handleRequestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      showToast(
        result === 'granted'
          ? settings.language === 'ar'
            ? 'تم تفعيل إشعارات المتصفح لمواقيت الصلاة.'
            : 'Browser notifications enabled for prayer alerts.'
          : settings.language === 'ar'
          ? 'تم رفض إذن إشعارات المتصفح؛ ستستمر التنبيهات داخل التطبيق.'
          : 'Browser notifications declined; in-app alerts remain active.'
      );
    } catch {
      // ignore permission prompt failure
    }
  }, [settings.language, showToast]);

  useLayoutEffect(() => {
    window.scrollTo({top: 0, left: 0, behavior: 'auto'});
  }, [activeTab]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void ensureSurahNamesFontLoaded();
      void loadQpcPageFont(1);
      void loadQpcPageFont(2);
      if (typeof document !== 'undefined' && document.fonts) {
        void document.fonts.load('24px AmiriQuran').catch(() => {});
        void document.fonts.load('24px UthmanicHafs').catch(() => {});
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);

  const handleNavigate = (
    tab: AppTab,
    params?: {surah?: number; ayah?: number; openReciters?: boolean}
  ) => {
    if (params) {
      setQuranJump(params);
    } else if (tab === 'quran') {
      setQuranJump({});
    }
    setActiveTab(tab);
  };

  const handleDetectLocation = () => {
    const applyTimezoneFallback = () => {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const tzLoc = inferLocationFromTimezone(tz);
      updateSettings({location: tzLoc, method: tzLoc.defaultMethod});
      showToast(
        settings.language === 'ar'
          ? `تم ضبط المواقيت تلقائياً حسب منطقتك: ${tzLoc.nameAr}`
          : `Prayer times updated to your region: ${tzLoc.nameEn}`
      );
    };

    if (!navigator.geolocation) {
      applyTimezoneFallback();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const detected = buildAutoDetectedLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          tz
        );
        updateSettings({location: detected, method: detected.defaultMethod});
        showToast(
          settings.language === 'ar'
            ? `تم تحديد منطقتك تلقائياً: ${detected.nameAr}`
            : `Prayer times updated for ${detected.nameEn}`
        );
      },
      () => {
        applyTimezoneFallback();
      },
      {enableHighAccuracy: false, timeout: 5000, maximumAge: 300_000}
    );
  };

  const handlePlaySurahAudio = useCallback(
    ({
      reciter,
      surah,
      blobUrl,
      remoteUrl,
      isOfflineCached,
      startAtSec,
      loop = false,
      activeAyahNumber,
      syncModeLabel,
    }: {
      reciter: ReciterItem;
      surah: QuranSurah;
      blobUrl?: string;
      remoteUrl: string;
      isOfflineCached: boolean;
      startAtSec?: number;
      loop?: boolean;
      activeAyahNumber?: number;
      syncModeLabel?: string;
    }) => {
      const src = blobUrl || remoteUrl;
      setSequentialQueue(null);
      startTrackPlayback(
        {
          id: `quran-${reciter.id}-${surah.number}`,
          title: `${surah.name} (${surah.englishName})`,
          subtitle: settings.language === 'ar' ? reciter.nameAr : reciter.nameEn,
          category: 'quran',
          src,
          isPlaying: true,
          currentTime: startAtSec || 0,
          duration: 0,
          volume: audioState?.volume ?? 0.85,
          muted: audioState?.muted ?? false,
          playbackRate: audioState?.playbackRate ?? 1,
          loop,
          isOfflineCached,
          quranContext: {
            reciterId: reciter.id,
            moshafId: settings.selectedMoshafId || reciter.moshaf[0]?.id || 0,
            surahNumber: surah.number,
            activeAyahNumber,
            syncModeLabel,
          },
        },
        startAtSec
      );
    },
    [
      audioState?.muted,
      audioState?.playbackRate,
      audioState?.volume,
      settings.language,
      settings.selectedMoshafId,
      startTrackPlayback,
    ]
  );

  const handleUpdateQuranContext = useCallback(
    (patch: {activeAyahNumber?: number; activeWordPosition?: number; syncModeLabel?: string}) => {
      setAudioState((prev) => {
        if (!prev || prev.category !== 'quran' || !prev.quranContext) return prev;
        if (
          prev.quranContext.activeAyahNumber === patch.activeAyahNumber &&
          prev.quranContext.activeWordPosition === patch.activeWordPosition &&
          prev.quranContext.syncModeLabel === patch.syncModeLabel
        ) {
          return prev;
        }
        return {
          ...prev,
          quranContext: {
            ...prev.quranContext,
            ...patch,
          },
        };
      });
    },
    []
  );

  const handleSetAudioLoop = useCallback((loop: boolean) => {
    if (audioElRef.current) {
      audioElRef.current.loop = loop;
    }
    setAudioState((p) => (p ? {...p, loop} : null));
  }, []);

  const handlePreviewMuezzin = useCallback(
    (muezzin: MuezzinItem) => {
      setSequentialQueue(null);
      startTrackPlayback({
        id: `muezzin-${muezzin.id}`,
        title: settings.language === 'ar' ? muezzin.nameAr : muezzin.nameEn,
        subtitle: settings.language === 'ar' ? muezzin.styleNoteAr : muezzin.styleNoteEn,
        category: 'adhan',
        src: muezzin.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: audioState?.volume ?? 0.85,
        muted: audioState?.muted ?? false,
        playbackRate: audioState?.playbackRate ?? 1,
        loop: false,
        isOfflineCached: true,
      });
    },
    [
      audioState?.muted,
      audioState?.playbackRate,
      audioState?.volume,
      settings.language,
      startTrackPlayback,
    ]
  );

  const handlePreviewIqamah = useCallback(
    (caller: IqamahCallerItem) => {
      setSequentialQueue(null);
      startTrackPlayback({
        id: `iqamah-${caller.id}`,
        title: settings.language === 'ar' ? caller.nameAr : caller.nameEn,
        subtitle: settings.language === 'ar' ? caller.styleNoteAr : caller.styleNoteEn,
        category: 'adhan',
        src: caller.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: audioState?.volume ?? 0.85,
        muted: audioState?.muted ?? false,
        playbackRate: audioState?.playbackRate ?? 1,
        loop: false,
        isOfflineCached: true,
      });
    },
    [
      audioState?.muted,
      audioState?.playbackRate,
      audioState?.volume,
      settings.language,
      startTrackPlayback,
    ]
  );

  const handlePlayTasbeehPhrase = useCallback(
    (phrase: TasbeehPhraseItem) => {
      setSequentialQueue(null);
      startTrackPlayback({
        id: `tasbeeh-${phrase.id}`,
        title: phrase.arabic,
        subtitle: phrase.source,
        category: 'tasbeeh',
        src: phrase.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: audioState?.volume ?? 0.85,
        muted: audioState?.muted ?? false,
        playbackRate: audioState?.playbackRate ?? 1,
        loop: true,
        isOfflineCached: true,
      });
    },
    [audioState?.muted, audioState?.playbackRate, audioState?.volume, startTrackPlayback]
  );

  const handlePlayTakbeer = (preset: TakbeerPreset, loop: boolean) => {
    setSequentialQueue(null);
    startTrackPlayback({
      id: preset.id,
      title: settings.language === 'ar' ? preset.titleAr : preset.titleEn,
      subtitle: settings.language === 'ar' ? preset.sanctuaryAr : preset.sanctuaryEn,
      category: 'takbeer',
      src: preset.audioUrl,
      isPlaying: true,
      currentTime: 0,
      duration: 0,
      volume: audioState?.volume ?? 0.85,
      muted: audioState?.muted ?? false,
      playbackRate: audioState?.playbackRate ?? 1,
      loop,
      isOfflineCached: true,
    });
  };

  const handlePlayAuthenticAudio = useCallback(
    (audioUrl: string | undefined, title: string, subtitle: string) => {
      if (!audioUrl) {
        showToast(
          settings.language === 'ar'
            ? 'لا يتوفر ملف صوتي مرفق لهذا الذكر حالياً.'
            : 'No audio file is attached to this item.'
        );
        return;
      }
      setSequentialQueue(null);
      startTrackPlayback({
        id: `audio-${Date.now()}`,
        title,
        subtitle,
        category: 'adhkar',
        src: audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: clampAdhkarVolume(settings.adhkarAudioVolume ?? 0.85),
        muted: Boolean(settings.adhkarAudioMuted),
        playbackRate: settings.adhkarAudioRate ?? 1,
        loop: false,
        isOfflineCached: audioUrl.startsWith('/audio/'),
      });
    },
    [
      settings.adhkarAudioMuted,
      settings.adhkarAudioRate,
      settings.adhkarAudioVolume,
      settings.language,
      showToast,
      startTrackPlayback,
    ]
  );

  const handlePlayDhikr = useCallback(
    (item: DhikrItem) => {
      const quranicReciterId =
        settings.selectedQuranicDuaReciterId ?? DEFAULT_QURANIC_DUA_RECITER_ID;
      const resolved = resolveAdhkarAudio(
        item,
        settings.selectedAdhkarReciterId,
        adhkarReciterMaps,
        quranicReciterId
      );
      if (!resolved) {
        const reciter = isQuranicDuaItem(item)
          ? getQuranicDuaReciter(quranicReciterId)
          : getGeneralAdhkarReciter(settings.selectedAdhkarReciterId);
        showToast(
          settings.language === 'ar'
            ? `التسجيل غير متوفر بصوت ${reciter.nameAr}.`
            : `Recording unavailable in ${reciter.nameEn}'s voice.`
        );
        return;
      }
      const title =
        resolved.scope === 'chapter' && resolved.chapterTitle
          ? `${resolved.chapterTitle} · ${resolved.reciterNameAr}`
          : item.source;
      const subtitle =
        resolved.scope === 'chapter'
          ? `تسجيل الباب كاملاً · ${item.arabic.slice(0, 64)}`
          : item.arabic.slice(0, 80);
      handlePlayAuthenticAudio(resolved.url, title, subtitle);
    },
    [
      adhkarReciterMaps,
      handlePlayAuthenticAudio,
      settings.language,
      settings.selectedAdhkarReciterId,
      settings.selectedQuranicDuaReciterId,
      showToast,
    ]
  );

  const handleStartSequentialAdhkar = useCallback(
    (items: DhikrItem[], startIndex = 0) => {
      const startItemId = items[startIndex]?.id;
      const quranicReciterId =
        settings.selectedQuranicDuaReciterId ?? DEFAULT_QURANIC_DUA_RECITER_ID;
      const {entries: queueItems, startIndex: resolvedStartIdx} =
        buildResolvedSequentialAdhkarQueue(
          items,
          settings.selectedAdhkarReciterId,
          adhkarReciterMaps,
          startItemId,
          quranicReciterId
        );
      if (queueItems.length === 0) {
        const reciter = getGeneralAdhkarReciter(settings.selectedAdhkarReciterId);
        showToast(
          settings.language === 'ar'
            ? `التسجيل غير متوفر بصوت ${reciter.nameAr} لهذه القائمة.`
            : `No recordings available in ${reciter.nameEn}'s voice for this list.`
        );
        return;
      }
      const safeIdx = ((resolvedStartIdx % queueItems.length) + queueItems.length) % queueItems.length;
      const chosen = queueItems[safeIdx];
      setSequentialQueue({
        kind: 'adhkar',
        items: queueItems,
        index: safeIdx,
        loop: true,
      });
      startTrackPlayback({
        id: `adhkar-seq-${chosen.id}`,
        title: chosen.title,
        subtitle: chosen.subtitle,
        category: 'adhkar',
        src: chosen.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: clampAdhkarVolume(settings.adhkarAudioVolume ?? 0.85),
        muted: Boolean(settings.adhkarAudioMuted),
        playbackRate: settings.adhkarAudioRate ?? 1,
        loop: false,
        isOfflineCached: chosen.audioUrl.startsWith('/audio/'),
      });
    },
    [
      adhkarReciterMaps,
      settings.adhkarAudioMuted,
      settings.adhkarAudioRate,
      settings.adhkarAudioVolume,
      settings.language,
      settings.selectedAdhkarReciterId,
      settings.selectedQuranicDuaReciterId,
      showToast,
      startTrackPlayback,
    ]
  );

  const handleStartSequentialTasbeeh = useCallback(
    (phrases: TasbeehPhraseItem[], startIndex = 0) => {
      const queueItems = phrases
        .filter((p) => Boolean(p.audioUrl))
        .map((p) => ({
          id: p.id,
          title: p.arabic,
          subtitle: p.source,
          audioUrl: p.audioUrl as string,
          source: p.source,
        }));
      if (queueItems.length === 0) return;
      const safeIdx = ((startIndex % queueItems.length) + queueItems.length) % queueItems.length;
      const chosen = queueItems[safeIdx];
      setSequentialQueue({
        kind: 'tasbeeh',
        items: queueItems,
        index: safeIdx,
        loop: true,
      });
      startTrackPlayback({
        id: `tasbeeh-seq-${chosen.id}`,
        title: chosen.title,
        subtitle: chosen.subtitle,
        category: 'tasbeeh',
        src: chosen.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: audioState?.volume ?? 0.85,
        muted: audioState?.muted ?? false,
        playbackRate: audioState?.playbackRate ?? 1,
        loop: false,
        isOfflineCached: chosen.audioUrl.startsWith('/audio/'),
      });
    },
    [audioState?.muted, audioState?.playbackRate, audioState?.volume, startTrackPlayback]
  );

  const handleStepSequentialQueue = useCallback(
    (delta: 1 | -1) => {
      const q = sequentialQueueRef.current;
      if (!q || q.items.length === 0) return;
      const targetIdx = (q.index + delta + q.items.length) % q.items.length;
      const chosen = q.items[targetIdx];
      setSequentialQueue({...q, index: targetIdx});
      startTrackPlayback({
        id: `${q.kind}-seq-${chosen.id}`,
        title: chosen.title,
        subtitle: chosen.subtitle,
        category: q.kind === 'tasbeeh' ? 'tasbeeh' : 'adhkar',
        src: chosen.audioUrl,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        volume: audioState?.volume ?? 0.85,
        muted: audioState?.muted ?? false,
        playbackRate: audioState?.playbackRate ?? 1,
        loop: false,
        isOfflineCached: chosen.audioUrl.startsWith('/audio/'),
      });
    },
    [audioState?.muted, audioState?.playbackRate, audioState?.volume, startTrackPlayback]
  );

  const handleStopSequentialQueue = useCallback(() => {
    setSequentialQueue(null);
    audioElRef.current?.pause();
    stopAudioClip();
    setAudioState(null);
  }, []);

  const handleUploadUserAudio = async (file: File, category: UserAudioTrack['category']) => {
    const id = `user-${Date.now()}`;
    const track: UserAudioTrack = {
      id,
      title: file.name.replace(/\.[^/.]+$/, ''),
      category,
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      createdAt: Date.now(),
    };
    await saveUserAudioTrack(track, file);
    const updated = await listUserAudioTracks();
    setUserTracks(updated);
    showToast(
      settings.language === 'ar'
        ? `تم حفظ "${track.title}" محلياً بدون نت.`
        : `Saved "${track.title}" locally for offline playback.`
    );
  };

  const handlePlayUserTrack = async (track: UserAudioTrack) => {
    const blob = await getUserAudioBlob(track.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    startTrackPlayback({
      id: track.id,
      title: track.title,
      subtitle: track.category,
      category: track.category,
      src: url,
      isPlaying: true,
      currentTime: 0,
      duration: 0,
      volume: audioState?.volume ?? 0.85,
      muted: audioState?.muted ?? false,
      playbackRate: audioState?.playbackRate ?? 1,
      loop: track.category === 'takbeer',
      isOfflineCached: true,
    });
  };

  const playPrayerAlertSound = useCallback(
    async (
      prayer: PrayerName,
      soundId: PrayerNotificationSoundId,
      kind: 'advance' | 'adhan' | 'iqamah',
      minutesBefore = 0
    ) => {
      const prayerLabel = labels.prayers[prayer];
      const message =
        kind === 'advance'
          ? settings.language === 'ar'
            ? `تذكير: تبقّى ${minutesBefore} دقيقة على أذان ${prayerLabel}`
            : `Reminder: ${minutesBefore} min remaining until ${prayerLabel}`
          : kind === 'iqamah'
          ? settings.language === 'ar'
            ? `حان الآن موعد إقامة صلاة ${prayerLabel}`
            : `It is now time for Iqamah of ${prayerLabel}`
          : settings.language === 'ar'
          ? `حان الآن موعد أذان ${prayerLabel}`
          : `It is now time for ${prayerLabel} prayer`;

      showToast(message);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(labels.appName, {
            body: message,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // ignore if Notification constructor blocked
        }
      }

      if (soundId === 'silent') return;

      if (soundId.startsWith('user:')) {
        const trackId = soundId.slice(5);
        const trackMeta = userTracks.find((t) => t.id === trackId);
        const blob = await getUserAudioBlob(trackId).catch(() => null);
        if (blob) {
          const url = URL.createObjectURL(blob);
          startTrackPlayback({
            id: `alert-${kind}-${prayer}-${trackId}`,
            title: trackMeta?.title || prayerLabel,
            subtitle: message,
            category: 'adhan',
            src: url,
            isPlaying: true,
            currentTime: 0,
            duration: 0,
            volume: audioState?.volume ?? 0.85,
            muted: audioState?.muted ?? false,
            playbackRate: 1,
            loop: false,
            isOfflineCached: true,
          });
          return;
        }
        playNotificationPresetSound('default_muezzin', {
          volume: audioState?.volume ?? 0.85,
          muezzinAudioUrl: selectedMuezzin.audioUrl,
        });
        return;
      }

      if (soundId.startsWith('muezzin:')) {
        const muezzinId = soundId.slice(8);
        const chosenMuezzin = MUEZZINS.find((m) => m.id === muezzinId) || selectedMuezzin;
        handlePreviewMuezzin(chosenMuezzin);
        return;
      }

      if (soundId.startsWith('iqamah:')) {
        const iqamahId = soundId.slice(7);
        const chosenIqamah = IQAMAH_CALLERS.find((c) => c.id === iqamahId) || selectedIqamah;
        handlePreviewIqamah(chosenIqamah);
        return;
      }

      const normalizedSound = normalizeNotificationSoundId(
        soundId,
        kind === 'iqamah' ? 'iqamah:iqamah_hadrawi' : 'default_muezzin'
      );
      if (normalizedSound === 'silent') return;

      if (normalizedSound === 'default_muezzin') {
        if (kind === 'advance') {
          startTrackPlayback({
            id: `advance-${prayer}`,
            title: settings.language === 'ar' ? `تنبيه مسبق لصلاة ${prayerLabel}` : `${prayerLabel} Advance Alert`,
            subtitle: message,
            category: 'adhkar',
            src: ISTIGHFAR_SALAWAT_AUDIO_URL,
            isPlaying: true,
            currentTime: 0,
            duration: 0,
            volume: audioState?.volume ?? 0.85,
            muted: audioState?.muted ?? false,
            playbackRate: 1,
            loop: false,
            isOfflineCached: true,
          });
        } else {
          handlePreviewMuezzin(selectedMuezzin);
        }
        return;
      }

      const presetUrl = getPresetAudioUrl(normalizedSound, selectedMuezzin.audioUrl);
      if (presetUrl) {
        startTrackPlayback({
          id: `alert-${kind}-${prayer}-${normalizedSound}`,
          title: prayerLabel,
          subtitle: message,
          category: 'adhan',
          src: presetUrl,
          isPlaying: true,
          currentTime: 0,
          duration: 0,
          volume: audioState?.volume ?? 0.85,
          muted: audioState?.muted ?? false,
          playbackRate: 1,
          loop: false,
          isOfflineCached: true,
        });
      }
    },
    [
      audioState?.muted,
      audioState?.volume,
      handlePreviewIqamah,
      handlePreviewMuezzin,
      labels.appName,
      labels.prayers,
      selectedIqamah,
      selectedMuezzin,
      settings.language,
      showToast,
      startTrackPlayback,
      userTracks,
    ]
  );

  const handleTestPrayerAlertSound = useCallback(
    (prayer: PrayerName, kind: 'advance' | 'adhan' | 'iqamah' = 'adhan') => {
      if (kind === 'iqamah') {
        const iqamahSoundId = settings.prayerIqamahSound?.[prayer] ?? 'iqamah:iqamah_hadrawi';
        void playPrayerAlertSound(prayer, iqamahSoundId, 'iqamah', 0);
        return;
      }
      const soundId = settings.prayerNotificationSound[prayer] ?? 'default_muezzin';
      const adv = settings.prayerAdvanceMinutes[prayer] ?? 0;
      void playPrayerAlertSound(
        prayer,
        soundId,
        kind === 'advance' && adv > 0 ? 'advance' : 'adhan',
        adv
      );
    },
    [
      playPrayerAlertSound,
      settings.prayerAdvanceMinutes,
      settings.prayerIqamahSound,
      settings.prayerNotificationSound,
    ]
  );

  // Live Prayer Adhan, Advance & Iqamah Scheduler
  useEffect(() => {
    const due = evaluateDuePrayerAlert({
      now,
      prayers: prayers.prayers,
      timezone: settings.location.timezone,
      remindersEnabled: settings.remindersEnabled,
      prayerAdhanEnabled: settings.prayerAdhanEnabled,
      prayerAdvanceMinutes: settings.prayerAdvanceMinutes,
      prayerNotificationSound: settings.prayerNotificationSound,
      iqamahMinutes: settings.iqamahMinutes,
      prayerIqamahSound: settings.prayerIqamahSound,
      firedAlertIds: firedAlertsRef.current,
    });
    if (!due) return;

    firedAlertsRef.current.add(due.id);
    if (firedAlertsRef.current.size > 40) {
      const entries = Array.from(firedAlertsRef.current).slice(-20);
      firedAlertsRef.current = new Set(entries);
    }
    void playPrayerAlertSound(due.prayer, due.soundId, due.kind, due.minutesBefore);
  }, [
    now,
    playPrayerAlertSound,
    prayers.prayers,
    settings.iqamahMinutes,
    settings.location.timezone,
    settings.prayerAdhanEnabled,
    settings.prayerAdvanceMinutes,
    settings.prayerIqamahSound,
    settings.prayerNotificationSound,
    settings.remindersEnabled,
  ]);

  const handleDeleteUserTrack = async (id: string) => {
    await deleteUserAudioTrack(id);
    setUserTracks(await listUserAudioTracks());
    const targetSound = `user:${id}` as PrayerNotificationSoundId;
    setSettings((prev) => {
      const nextAdhanSounds = {...prev.prayerNotificationSound};
      const nextIqamahSounds = {...prev.prayerIqamahSound};
      let changed = false;
      (Object.keys(nextAdhanSounds) as PrayerName[]).forEach((p) => {
        if (nextAdhanSounds[p] === targetSound) {
          nextAdhanSounds[p] = 'default_muezzin';
          changed = true;
        }
        if (nextIqamahSounds[p] === targetSound) {
          nextIqamahSounds[p] = 'iqamah:iqamah_hadrawi';
          changed = true;
        }
      });
      return changed
        ? {
            ...prev,
            prayerNotificationSound: nextAdhanSounds,
            prayerIqamahSound: nextIqamahSounds,
          }
        : prev;
    });
  };

  const handleToggleFavoriteDhikr = (id: string) => {
    setFavoriteDhikrIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleDhikrReminder = (id: string) => {
    setSettings((prev) => {
      const current = prev.reminderDhikrIds || [];
      const next = current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
      return {...prev, reminderDhikrIds: next};
    });
  };

  const handleAddUserDhikr = (item: Omit<DhikrItem, 'id'> & {enableReminder?: boolean}) => {
    const {enableReminder, ...dhikrData} = item;
    const id = `user-dhikr-${Date.now()}`;
    setAdhkarList((prev) => [{...dhikrData, id}, ...prev]);
    if (enableReminder) {
      setSettings((prev) => ({
        ...prev,
        reminderDhikrIds: [id, ...(prev.reminderDhikrIds || [])],
      }));
    }
    showToast(
      settings.language === 'ar'
        ? 'تم حفظ الذكر بنجاح في مكتبتك.'
        : 'Custom Dhikr saved to your library.'
    );
  };

  const handleDeleteUserDhikr = (id: string) => {
    setAdhkarList((prev) => prev.filter((d) => d.id !== id));
    setFavoriteDhikrIds((prev) => prev.filter((x) => x !== id));
    setSettings((prev) => ({
      ...prev,
      reminderDhikrIds: (prev.reminderDhikrIds || []).filter((x) => x !== id),
    }));
  };

  const appendAudit = (action: string, target: string, details: string) => {
    setAuditLogs((prev) => [
      {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: 'Admin',
        action,
        target,
        details,
      },
      ...prev,
    ]);
  };

  const handleExportBackup = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      favoriteDhikrIds,
      adhkarList,
      eventsList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hisn-al-waqt-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const data = JSON.parse(jsonText);
      if (data.settings) setSettings((prev) => mergeAppSettings(prev, data.settings));
      if (Array.isArray(data.favoriteDhikrIds)) setFavoriteDhikrIds(data.favoriteDhikrIds);
      if (Array.isArray(data.adhkarList)) setAdhkarList(mergeAdhkarCatalog(data.adhkarList));
      if (Array.isArray(data.eventsList)) setEventsList(data.eventsList);
    } catch {
      showToast('Invalid backup JSON file.');
    }
  };

  const handleToggleGlobalPlay = () => {
    if (!audioState) return;
    const el = audioElRef.current;
    if (audioState.isPlaying) {
      el?.pause();
      stopAudioClip();
      setAudioState((p) => (p ? {...p, isPlaying: false} : null));
    } else if (audioState.src && el) {
      el.play().catch(() => {});
      setAudioState((p) => (p ? {...p, isPlaying: true} : null));
    }
  };

  const handleStopGlobalAudio = () => {
    setSequentialQueue(null);
    audioElRef.current?.pause();
    stopAudioClip();
    setAudioState(null);
  };

  const handleSeekGlobalAudio = useCallback((sec: number) => {
    const safeSec = Math.max(0, sec);
    const el = audioElRef.current;
    if (el) {
      if (el.readyState >= 1) {
        pendingSeekRef.current = null;
        el.currentTime = safeSec;
      } else {
        pendingSeekRef.current = safeSec;
      }
    }
    setAudioState((p) => (p ? {...p, currentTime: safeSec} : null));
  }, []);

  const isArabicLayout = langMeta.dir === 'rtl';
  const activeBackground = getAppBackground(settings.backgroundId);

  return (
    <div className="relative min-h-dvh flex flex-col lg:flex-row bg-[#F4EFE3] dark:bg-[#071E17] text-[#102A22] dark:text-[#F5F1E6] islamic-lattice-bg transition-colors">
      {/* Live Islamic Wallpaper Layer (updates immediately when user picks from gallery) */}
      {activeTab !== 'quran' && activeTab !== 'tv' && (
        <div
          aria-hidden="true"
          data-testid="app-wallpaper-layer"
          data-background-id={activeBackground.id}
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        >
          <img
            src={activeBackground.img}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-[0.18] dark:opacity-[0.26] transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F4EFE3]/70 via-[#F4EFE3]/75 to-[#F4EFE3]/90 dark:from-[#071E17]/65 dark:via-[#071E17]/72 dark:to-[#071E17]/90" />
        </div>
      )}

      {/* Unified Sidebar + Mobile Bottom Tab Bar (hidden in full-screen Quran & TV modes) */}
      {activeTab !== 'quran' && activeTab !== 'tv' && (
        <Sidebar activeTab={activeTab} onSelectTab={(tab) => handleNavigate(tab)} labels={labels} />
      )}

      {/* Mobile Compact Header (< 60px + safe-area top) */}
      {activeTab !== 'quran' && activeTab !== 'tv' && (
      <header className="lg:hidden sticky top-0 z-30 bg-[#0D3B2E] text-[#FBF8F1] border-b border-[#D4AF37]/30 mobile-top-header flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/src/assets/images/hisn_brand_emblem_1797345412491.jpg"
            alt="HISN AL-WAQT"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-[#D4AF37]/40 shrink-0"
          />
          <span className="font-quran text-lg sm:text-xl font-bold text-[#E5C364] truncate">
            {labels.appName}
          </span>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('quran', {openReciters: true})}
            aria-label={labels.navRecitations}
            className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10"
          >
            <Headphones className="w-4 h-4 text-[#E5C364]" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tasbeeh_audio')}
            aria-label={labels.navTasbeehAudio}
            className="hidden min-[380px]:inline-flex p-1.5 sm:p-2 rounded-lg hover:bg-white/10"
          >
            <Volume2 className="w-4 h-4 text-[#E5C364]" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            aria-label={labels.navCalendar}
            className="hidden min-[380px]:inline-flex p-1.5 sm:p-2 rounded-lg hover:bg-white/10"
          >
            <Calendar className="w-4 h-4 text-[#E5C364]" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tv')}
            aria-label={labels.navTv}
            className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10"
          >
            <Tv className="w-4 h-4 text-[#E5C364]" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
            }
            aria-label="Toggle theme"
            className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#E5C364]" />
            ) : (
              <Moon className="w-4 h-4 text-[#E5C364]" />
            )}
          </button>
        </div>
      </header>
      )}

      {/* Main Content Area (Quran route remains isolated and untouched) */}
      <main
        className={
          activeTab === 'quran'
            ? 'relative z-10 flex-1 min-w-0 w-full p-0'
            : `relative z-10 flex-1 adaptive-main-shell${
                useAutoHideAudio && audioState && mobileAudioVisible
                  ? ' has-mobile-audio-bar'
                  : !useAutoHideAudio && audioState
                  ? ' has-desktop-audio-bar'
                  : ''
              }`
        }
      >
        {activeTab === 'dashboard' && (
          <DashboardView
            now={now}
            settings={settings}
            labels={labels}
            prayers={prayers}
            ayahOfTheDay={ayahOfTheDay}
            featuredDhikr={featuredDhikr}
            selectedMuezzin={selectedMuezzin}
            favoriteDhikrIds={favoriteDhikrIds}
            isArabicLayout={isArabicLayout}
            onNavigate={handleNavigate}
            onCityChange={(city) => updateSettings({location: city, method: city.defaultMethod})}
            onDetectLocation={handleDetectLocation}
            onLanguageChange={(language) => updateSettings({language})}
            onToggleTheme={() =>
              updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
            }
            onPlayAyahAudio={() =>
              handlePlayAuthenticAudio(
                getAyahRecitationAudioUrl(ayahOfTheDay.surah, ayahOfTheDay.ayah),
                `${labels.ayahOfTheDay} · ${ayahOfTheDay.surahNameAr} (${ayahOfTheDay.ayah})`,
                settings.language === 'ar'
                  ? 'تلاوة الشيخ مشاري راشد العفاسي'
                  : 'Recitation by Sheikh Mishary Alafasy'
              )
            }
            onPreviewMuezzin={() => handlePreviewMuezzin(selectedMuezzin)}
            onToggleFavoriteDhikr={handleToggleFavoriteDhikr}
          />
        )}

        {activeTab === 'quran' && (
          <QuranView
            initialSurah={quranJump.surah}
            initialAyah={quranJump.ayah}
            initialOpenReciters={quranJump.openReciters}
            settings={settings}
            labels={labels}
            activeAudioTrackId={audioState?.id}
            activeAudioSrc={audioState?.src}
            isAudioPlaying={audioState?.isPlaying}
            audioCurrentTime={audioState?.currentTime}
            audioDuration={audioState?.duration}
            onSeekAudio={handleSeekGlobalAudio}
            onStopAudio={handleStopGlobalAudio}
            onToggleGlobalAudio={handleToggleGlobalPlay}
            onSetAudioLoop={handleSetAudioLoop}
            onUpdateQuranContext={handleUpdateQuranContext}
            onRegisterQuranHandlers={(handlers) => {
              quranStepVerseRef.current = handlers.stepVerse;
              quranStepSurahRef.current = handlers.stepSurah;
              quranEndedRef.current = handlers.onEnded;
            }}
            onUpdateSettings={updateSettings}
            onPlaySurahAudio={handlePlaySurahAudio}
            onExitQuran={() => setActiveTab('dashboard')}
            onPlayCardAudio={(url, title, fallbackText) =>
              handlePlayAuthenticAudio(url, title, fallbackText.slice(0, 60))
            }
            isMobile={isMobile}
            isMobileLandscape={isMobileLandscape}
            isTablet={isTablet}
            useSinglePageMushaf={useSinglePageMushaf}
            canShowSpread={canShowSpread}
            onRevealMobileAudio={useAutoHideAudio ? handleRevealMobileAudio : undefined}
          />
        )}

        {activeTab === 'adhkar' && (
          <AdhkarView
            adhkar={fullAdhkarCatalog}
            favoriteIds={favoriteDhikrIds}
            settings={settings}
            labels={labels}
            reciterMaps={adhkarReciterMaps}
            activeAudioState={audioState}
            activeSequentialDhikrId={
              sequentialQueue?.kind === 'adhkar'
                ? sequentialQueue.items[sequentialQueue.index]?.id
                : undefined
            }
            isSequentialPlaying={
              sequentialQueue?.kind === 'adhkar' && Boolean(audioState?.isPlaying)
            }
            sequentialPosition={
              sequentialQueue?.kind === 'adhkar'
                ? {index: sequentialQueue.index, total: sequentialQueue.items.length}
                : null
            }
            onToggleFavorite={handleToggleFavoriteDhikr}
            onPlayDhikr={handlePlayDhikr}
            onPreviewReciter={(url, title, subtitle) =>
              handlePlayAuthenticAudio(url, title, subtitle)
            }
            onToggleGlobalPlay={handleToggleGlobalPlay}
            onStopGlobalAudio={handleStopGlobalAudio}
            onStartSequentialAdhkar={handleStartSequentialAdhkar}
            onStepSequential={handleStepSequentialQueue}
            onStopSequential={handleStopSequentialQueue}
            onUpdateSettings={updateSettings}
            onAddUserDhikr={handleAddUserDhikr}
            onDeleteUserDhikr={handleDeleteUserDhikr}
            onToggleDhikrReminder={handleToggleDhikrReminder}
            onPlayReminderNow={playSelectedDhikrReminder}
            isMobile={isMobile}
          />
        )}

        {activeTab === 'library' && (
          <IslamicLibraryView
            settings={settings}
            onOpenQuranWithOptions={({scriptId, editionId}) => {
              const patch: Partial<AppSettings> = {};
              if (scriptId) patch.selectedScriptId = scriptId;
              if (editionId) patch.selectedEditionId = editionId;
              if (Object.keys(patch).length > 0) {
                updateSettings(patch);
              }
              setActiveTab('quran');
            }}
          />
        )}

        {activeTab === 'tasbeeh_audio' && (
          <TasbeehAudioView
            settings={settings}
            labels={labels}
            userTracks={userTracks}
            activeSequentialTasbeehId={
              sequentialQueue?.kind === 'tasbeeh'
                ? sequentialQueue.items[sequentialQueue.index]?.id
                : undefined
            }
            isSequentialPlaying={
              sequentialQueue?.kind === 'tasbeeh' && Boolean(audioState?.isPlaying)
            }
            sequentialPosition={
              sequentialQueue?.kind === 'tasbeeh'
                ? {index: sequentialQueue.index, total: sequentialQueue.items.length}
                : null
            }
            onPlayTasbeehPhrase={handlePlayTasbeehPhrase}
            onStartSequentialTasbeeh={handleStartSequentialTasbeeh}
            onStepSequential={handleStepSequentialQueue}
            onStopSequential={handleStopSequentialQueue}
            onUploadUserAudio={handleUploadUserAudio}
            onPlayUserTrack={handlePlayUserTrack}
          />
        )}

        {activeTab === 'prayer' && (
          <PrayerAdhanView
            settings={settings}
            labels={labels}
            prayers={prayers}
            userTracks={userTracks}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onUpdateSettings={updateSettings}
            onDetectLocation={handleDetectLocation}
            onPreviewMuezzin={handlePreviewMuezzin}
            onPreviewIqamah={handlePreviewIqamah}
            onTestPrayerAlertSound={handleTestPrayerAlertSound}
            onPlayTakbeer={handlePlayTakbeer}
            onUploadUserAudio={handleUploadUserAudio}
            onPlayUserTrack={handlePlayUserTrack}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            now={now}
            settings={settings}
            labels={labels}
            events={eventsList}
            isArabicLayout={isArabicLayout}
          />
        )}

        {(activeTab === 'settings' || activeTab === 'admin') && (
          <SettingsAdminView
            initialSection={activeTab === 'admin' ? 'admin' : 'settings'}
            settings={settings}
            labels={labels}
            adhkar={fullAdhkarCatalog}
            events={eventsList}
            userTracks={userTracks}
            auditLogs={auditLogs}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onTestPrayerAlertSound={handleTestPrayerAlertSound}
            onTestIstighfarSalawat={playIstighfarSalawatVoice}
            onUpdateSettings={updateSettings}
            onUploadUserAudio={handleUploadUserAudio}
            onDeleteUserTrack={handleDeleteUserTrack}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onAddAdminDhikr={(item) => {
              const id = `admin-dhikr-${Date.now()}`;
              setAdhkarList((prev) => [{...item, id}, ...prev]);
              appendAudit('ADD_DHIKR', id, `Added Dhikr (${item.source})`);
            }}
            onToggleDhikrReviewed={(id) => {
              setAdhkarList((prev) =>
                prev.map((d) => (d.id === id ? {...d, reviewed: !d.reviewed} : d))
              );
              appendAudit('TOGGLE_DHIKR_REVIEW', id, 'Changed publication review state');
            }}
            onAddAdminEvent={(ev) => {
              const id = `ev-${Date.now()}`;
              setEventsList((prev) => [...prev, {...ev, id}]);
              appendAudit('ADD_ISLAMIC_EVENT', id, ev.titleEn);
            }}
            onRefreshWidgets={() => {
              setNow(new Date());
              showToast(
                settings.language === 'ar'
                  ? 'تم تحديث بيانات الويدجات والمواقيت.'
                  : 'Live prayer and Ayah widgets refreshed.'
              );
            }}
          />
        )}
      </main>

      {/* Full-Screen Smart TV / Smart Display Mode */}
      {activeTab === 'tv' && (
        <TVDisplayView
          now={now}
          settings={settings}
          labels={labels}
          prayers={prayers}
          allAdhkar={fullAdhkarCatalog}
          selectedMuezzin={selectedMuezzin}
          activeSequentialDhikrId={
            sequentialQueue?.kind === 'adhkar'
              ? sequentialQueue.items[sequentialQueue.index]?.id
              : undefined
          }
          isSequentialPlaying={
            sequentialQueue?.kind === 'adhkar' && Boolean(audioState?.isPlaying)
          }
          sequentialPosition={
            sequentialQueue?.kind === 'adhkar'
              ? {index: sequentialQueue.index, total: sequentialQueue.items.length}
              : null
          }
          onExitTV={() => setActiveTab('dashboard')}
          onNavigate={(tab) => setActiveTab(tab)}
          onToggleAutoSpeak={() => updateSettings({tvAutoSpeak: !settings.tvAutoSpeak})}
          onStartSequentialAdhkar={handleStartSequentialAdhkar}
          onStepSequential={handleStepSequentialQueue}
          onStopSequential={handleStopSequentialQueue}
          onPlayDhikrAudio={handlePlayDhikr}
          onPlayTasbeehPhrase={handlePlayTasbeehPhrase}
          onPreviewMuezzin={() => handlePreviewMuezzin(selectedMuezzin)}
          isMobile={isMobile}
          isMobileLandscape={isMobileLandscape}
        />
      )}

      {/* Persistent Global Audio Player Bar */}
      <GlobalAudioBar
        audio={audioState}
        isMobile={useAutoHideAudio}
        isArabic={settings.language === 'ar'}
        isInQuranView={activeTab === 'quran'}
        mobileVisible={mobileAudioVisible}
        onMobileReveal={handleRevealMobileAudio}
        onMobileHide={() => {
          clearMobileAudioTimer();
          setMobileAudioVisible(false);
        }}
        onMobileInteract={() => scheduleMobileAudioAutoHide()}
        onMobileHoldChange={handleMobileAudioHoldChange}
        onRetry={handleRetryGlobalAudio}
        onTogglePlay={handleToggleGlobalPlay}
        onStop={handleStopGlobalAudio}
        onSeek={handleSeekGlobalAudio}
        onSkip={(delta) => {
          if (audioElRef.current && audioState?.src) {
            audioElRef.current.currentTime = Math.max(0, audioElRef.current.currentTime + delta);
          }
        }}
        onStepVerse={(delta) => quranStepVerseRef.current?.(delta)}
        onStepSurah={(delta) => quranStepSurahRef.current?.(delta)}
        onVolumeChange={(vol) => {
          const safeVol = clampAdhkarVolume(vol);
          if (audioElRef.current) audioElRef.current.volume = safeVol;
          setAudioState((p) => {
            if (!p) return null;
            if (p.category === 'adhkar') {
              updateSettings({adhkarAudioVolume: safeVol, adhkarAudioMuted: safeVol === 0});
            }
            return {...p, volume: safeVol, muted: safeVol === 0};
          });
        }}
        onToggleMute={() => {
          setAudioState((p) => {
            if (!p) return null;
            const muted = !p.muted;
            if (audioElRef.current) audioElRef.current.volume = muted ? 0 : p.volume;
            if (p.category === 'adhkar') {
              updateSettings({adhkarAudioMuted: muted});
            }
            return {...p, muted};
          });
        }}
        onRateChange={(rate) => {
          if (audioElRef.current) audioElRef.current.playbackRate = rate;
          setAudioState((p) => {
            if (!p) return null;
            if (p.category === 'adhkar') {
              updateSettings({adhkarAudioRate: rate});
            }
            return {...p, playbackRate: rate};
          });
        }}
        onToggleLoop={() => {
          setAudioState((p) => {
            if (!p) return null;
            const loop = !p.loop;
            if (audioElRef.current) audioElRef.current.loop = loop;
            return {...p, loop};
          });
        }}
      />

      {/* Offline Status Banner */}
      <OfflineBanner labels={labels} />

      {/* Sanctuary Reminder Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 bg-[#0D3B2E] text-[#E5C364] border border-[#D4AF37]/50 px-5 py-3 rounded-2xl shadow-xl text-xs sm:text-sm font-semibold w-[min(92vw,32rem)] text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
