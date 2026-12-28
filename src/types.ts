export type AppTab =
  | 'dashboard'
  | 'quran'
  | 'adhkar'
  | 'library'
  | 'tasbeeh_audio'
  | 'prayer'
  | 'calendar'
  | 'tv'
  | 'settings'
  | 'admin';

export type LanguageCode = 'ar' | 'en' | 'tr' | 'id' | 'hi' | 'ur' | 'am' | 'ps' | 'prs' | 'bn';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerMethodId =
  | 'UmmAlQura'
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'Karachi'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Tehran';

export type MadhabId = 'shafi' | 'hanafi';

export interface CityLocation {
  id: string;
  nameAr: string;
  nameEn: string;
  countryAr: string;
  countryEn: string;
  latitude: number;
  longitude: number;
  timezone: string;
  defaultMethod: PrayerMethodId;
}

export interface PrayerOffsets {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export interface PrayerEntry {
  key: PrayerName;
  time: Date;
  formatted: string;
}

export interface CalculatedPrayers {
  prayers: PrayerEntry[];
  sunrise: Date;
  sunriseFormatted: string;
  nextPrayer: PrayerName;
  nextPrayerTime: Date;
  countdownSeconds: number;
  countdownText: string;
  activeIqamahPrayer: PrayerName | null;
  iqamahRemainingSeconds: number;
  iqamahRemainingText: string;
}

export type AdvanceAlertMinutes = 0 | 5 | 10 | 15 | 20 | 30;

export type BuiltinNotificationSoundId =
  | 'default_muezzin'
  | 'makkah_takbeer'
  | 'madinah_takbeer'
  | 'silent';

export type PrayerNotificationSoundId =
  | BuiltinNotificationSoundId
  | `user:${string}`
  | `muezzin:${string}`
  | `iqamah:${string}`;

export interface DuePrayerAlert {
  id: string;
  prayer: PrayerName;
  kind: 'advance' | 'adhan' | 'iqamah';
  minutesBefore: number;
  soundId: PrayerNotificationSoundId;
  scheduledTime: Date;
}

export interface QuranAyah {
  n: number; // numberInSurah
  g: number; // global number
  t: string; // canonical Uthmani Arabic text
  j: number; // juz
  p: number; // page
}

export interface QuranSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: 'Meccan' | 'Medinan' | string;
  ayahs: QuranAyah[];
}

export interface ReciterMoshaf {
  id: number;
  name: string;
  server: string;
  surah_total: number;
  surah_list: string;
}

export interface ReciterItem {
  id: number;
  nameAr: string;
  nameEn: string;
  letter?: string;
  moshaf: ReciterMoshaf[];
}

export type DhikrCategory =
  | 'morning'
  | 'evening'
  | 'sleep'
  | 'waking'
  | 'post_prayer'
  | 'quranic_dua'
  | 'general_dua';

export interface DhikrItem {
  id: string;
  category: DhikrCategory;
  arabic: string;
  translationEn: string;
  translations?: Partial<Record<LanguageCode, string>>;
  source: string;
  authenticity: string;
  reviewed: boolean;
  repeatHint?: string;
  repeatCount?: number;
  chapterId?: number;
  chapterTitleAr?: string;
  audioUrl?: string;
  surahRef?: {surah: number; ayah: number};
}

export interface HisnRawEntry {
  id: string;
  chapterId: number;
  chapterTitleAr: string;
  chapterTitleEn?: string;
  chapterTitleTr?: string;
  category: DhikrCategory;
  arabic: string;
  translationEn?: string;
  translationTr?: string;
  repeatCount: number;
  repeatHint?: string;
  audioUrl?: string;
  source: string;
}

export interface SurahBitaqah {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  revelationType: string;
  ayahsCount: number;
  wordsCount: number;
  lettersCount: number;
  nameMeaning: string;
  nameReason: string;
  otherNames: string;
  generalPurpose: string;
  revelationReason: string;
  virtue: string;
  occasions: string;
  audioUrl?: string;
}

export interface NameOfAllah {
  id: number;
  name: string;
  nameArabic: string;
  meaning: string;
  explanation: string;
}

export interface MuezzinItem {
  id: string;
  nameAr: string;
  nameEn: string;
  locationAr: string;
  locationEn: string;
  license: string;
  attribution: string;
  audioUrl?: string;
  voicePitchHz: number;
  styleNoteAr: string;
  styleNoteEn: string;
}

export interface IqamahCallerItem {
  id: string;
  nameAr: string;
  nameEn: string;
  locationAr: string;
  locationEn: string;
  styleNoteAr: string;
  styleNoteEn: string;
  audioUrl: string;
  attribution: string;
  license: string;
}

export interface AuthenticAudioSourceMeta {
  id: string;
  nameAr: string;
  nameEn: string;
  license: string;
  attribution: string;
}

export interface TasbeehPhraseItem {
  id: string;
  arabic: string;
  transliteration: string;
  translationEn: string;
  source: string;
  audioUrl?: string;
}

export interface TakbeerPreset {
  id: string;
  titleAr: string;
  titleEn: string;
  sanctuaryAr: string;
  sanctuaryEn: string;
  license: string;
  audioUrl?: string;
  phrases: string[];
}

export interface UserAudioTrack {
  id: string;
  title: string;
  category: 'adhan' | 'iqamah' | 'takbeer' | 'quran' | 'tasbeeh' | 'adhkar';
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

export interface IslamicEvent {
  id: string;
  hijriMonth: number;
  hijriDay: number;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
}

export type QuranRepeatMode = 'none' | 'verse' | 'range' | 'surah';

export type QuranSyncSourceKind =
  | 'qurancom-segments'
  | 'qurancom-verses'
  | 'mp3quran-verses'
  | 'estimated-verses';

export interface WordSegmentTimestamp {
  wordPosition: number; // 1-based Quranic word index within verse
  startMs: number;
  endMs: number;
}

export interface VerseSyncTiming {
  verseKey: string; // e.g. "1:2"
  ayahNumber: number;
  startMs: number;
  endMs: number;
  segments: WordSegmentTimestamp[];
}

export interface SurahSyncTimeline {
  reciterId: number;
  moshafId: number;
  surahNumber: number;
  audioUrl: string;
  source: QuranSyncSourceKind;
  hasWordTiming: boolean;
  verses: VerseSyncTiming[];
}

export interface AudioPlaybackState {
  id: string;
  title: string;
  subtitle: string;
  category: 'quran' | 'adhan' | 'iqamah' | 'tasbeeh' | 'takbeer' | 'adhkar';
  src?: string;
  blobId?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackRate: 0.75 | 1 | 1.25 | 1.5;
  loop: boolean;
  isOfflineCached: boolean;
  isLoading?: boolean;
  error?: string;
  quranContext?: {
    reciterId: number;
    moshafId: number;
    surahNumber: number;
    activeAyahNumber?: number;
    activeWordPosition?: number;
    syncModeLabel?: string;
  };
}

export type AppBackgroundId =
  | 'makkah'
  | 'madinah'
  | 'aqsa'
  | 'nabawi_umbrellas'
  | 'mosque_night_reflection'
  | 'andalusian_courtyard'
  | 'meadow'
  | 'archway'
  | 'desert_dawn'
  | 'golden_lanterns'
  | 'emerald_lattice'
  | 'night_sanctuary'
  | 'emerald_mihrab'
  | 'royal_navy_stars'
  | 'ivory_parchment'
  | 'gold_arabesque'
  | 'dawn_horizon'
  | 'maghrib_amber'
  | 'turquoise_dome'
  | 'obsidian_gold'
  | 'olive_sanctuary'
  | 'cedar_manuscript'
  | 'silver_moon'
  | 'pearl_marble';

export interface AppSettings {
  language: LanguageCode;
  theme: 'light' | 'dark';
  backgroundId: AppBackgroundId;
  widgetOpacity: number;
  clock24h: boolean;
  quranFontSize: number;
  adhkarFontSize: number;
  autoNextSurah: boolean;
  remindersEnabled: boolean;
  istighfarIntervalMinutes: 0 | 15 | 30 | 60;
  preAdhanMinutes: 0 | 10 | 15;
  prayerAdhanEnabled: Record<PrayerName, boolean>;
  prayerAdvanceMinutes: Record<PrayerName, AdvanceAlertMinutes>;
  prayerNotificationSound: Record<PrayerName, PrayerNotificationSoundId>;
  prayerIqamahSound: Record<PrayerName, PrayerNotificationSoundId>;
  morningEveningReminder: boolean;
  occasionsReminder: boolean;
  reminderDhikrIds: string[];
  iqamahMinutes: Record<PrayerName, number>;
  location: CityLocation;
  method: PrayerMethodId;
  madhab: MadhabId;
  offsets: PrayerOffsets;
  selectedMuezzinId: string;
  selectedIqamahId?: string;
  selectedReciterId: number;
  selectedMoshafId?: number;
  selectedEditionId?: string;
  selectedTranslitId?: string;
  selectedScriptId?: string;
  selectedFontId?: string;
  selectedAyahReciterId?: string;
  selectedAdhkarReciterId?: string;
  selectedQuranicDuaReciterId?: string;
  adhkarAudioVolume?: number;
  adhkarAudioMuted?: boolean;
  adhkarAudioRate?: 0.75 | 1 | 1.25 | 1.5;
  tvAutoSpeak: boolean;
  tvLowInteractionMode: boolean;
  khatmahBookmark: {surah: number; ayah: number; updatedAt: string} | null;
}

export interface QuranEditionItem {
  id: string;
  code: string;
  language: string;
  author: string;
  direction: 'ltr' | 'rtl';
  kind: 'translation' | 'transliteration' | 'tafseer';
  source: 'local' | 'fawazahmed0' | 'risanb';
  chapterUrl?: string;
}

export interface QuranScriptItem {
  id: string;
  labelAr: string;
  labelEn: string;
  riwayah: string;
  source: 'local' | 'risanb' | 'fawazahmed0';
  chapterUrl?: string;
  fontId?: string;
}

export interface QuranFontItem {
  id: string;
  name: string;
  family: string;
  labelAr: string;
  designer: string;
  woff2: string;
  ttf: string;
}

export interface AyahReciterItem {
  id: string;
  nameEn: string;
  bitrateKbps: number;
  reading: string;
  urlTemplate: string;
}

export interface QuranCatalogData {
  scripts: QuranScriptItem[];
  editions: QuranEditionItem[];
  fonts: QuranFontItem[];
  ayahReciters: AyahReciterItem[];
}

export interface QuranSajdaInfo {
  id: number;
  recommended: boolean;
  obligatory: boolean;
}

export interface QuranInfoData {
  sajdas: Record<string, QuranSajdaInfo>;
  ayahMeta: Record<string, [number, number, number]>; // [manzil, ruku, maqra]
}

