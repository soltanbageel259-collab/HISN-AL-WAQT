import type {
  QuranInfoData,
  QuranRepeatMode,
  QuranSurah,
  ReciterMoshaf,
  SurahSyncTimeline,
  VerseSyncTiming,
  WordSegmentTimestamp,
} from '../types';
import {computeAyahTimeRanges} from './mushafTracking';
import {JUZ_NAMES} from './qpcMushaf';

export interface QcomRecitationMapping {
  qcomId: number;
  hasWordSegments: boolean;
}

/**
 * Verified mappings from bundled `reciters.json` `(reciterId, moshafId)` pairs
 * to Quran.com v4 chapter_recitations with real timestamps & word segments.
 */
export const QCOM_RECITER_MAP: Record<string, QcomRecitationMapping> = {
  '123:123': {qcomId: 7, hasWordSegments: true}, // Mishary Rashid Alafasy (Murattal)
  '51:53': {qcomId: 2, hasWordSegments: true}, // AbdulBaset AbdulSamad (Murattal)
  '51:51': {qcomId: 1, hasWordSegments: true}, // AbdulBaset AbdulSamad (Mujawwad)
  '54:54': {qcomId: 3, hasWordSegments: true}, // Abdur-Rahman as-Sudais
  '4:4': {qcomId: 4, hasWordSegments: true}, // Abu Bakr al-Shatri
  '89:89': {qcomId: 5, hasWordSegments: true}, // Hani ar-Rifai
  '118:118': {qcomId: 6, hasWordSegments: true}, // Mahmoud Khalil Al-Husary (Murattal)
  '112:112': {qcomId: 9, hasWordSegments: true}, // Mohamed Siddiq al-Minshawi (Murattal)
  '31:31': {qcomId: 10, hasWordSegments: true}, // Saud ash-Shuraym
  '106:106': {qcomId: 11, hasWordSegments: false}, // Mohamed al-Tablawi (verse-level only)
};

export function getQcomMapping(
  reciterId: number,
  moshafId: number
): QcomRecitationMapping | null {
  return QCOM_RECITER_MAP[`${reciterId}:${moshafId}`] || null;
}

/**
 * Resolves the best Moshaf for a reciter when no explicit Moshaf is active:
 * 1) explicit preferredMoshafId if present
 * 2) verified word-segment Moshaf (e.g. Mishary Hafs 123 over Al-Duri 124)
 * 3) any QCom-mapped or canonical Hafs Moshaf
 * 4) first Moshaf
 */
export function getPreferredMoshaf(
  reciter: {id: number; moshaf: ReciterMoshaf[]} | null | undefined,
  preferredMoshafId?: number
): ReciterMoshaf | null {
  if (!reciter || !Array.isArray(reciter.moshaf) || reciter.moshaf.length === 0) return null;
  if (preferredMoshafId !== undefined) {
    const exact = reciter.moshaf.find((m) => m.id === preferredMoshafId);
    if (exact) return exact;
  }
  const wordSynced = reciter.moshaf.find((m) => getQcomMapping(reciter.id, m.id)?.hasWordSegments);
  if (wordSynced) return wordSynced;
  const qcomMapped = reciter.moshaf.find((m) => Boolean(getQcomMapping(reciter.id, m.id)));
  if (qcomMapped) return qcomMapped;
  const hafsMatched = reciter.moshaf.find(
    (m) => m.id === reciter.id || (m.name.includes('حفص') && m.name.includes('مرتل'))
  );
  if (hafsMatched) return hafsMatched;
  return reciter.moshaf[0] || null;
}

export function getMp3QuranSurahUrl(
  moshaf: Pick<ReciterMoshaf, 'server'> | null | undefined,
  surahNumber: number
): string {
  if (!moshaf?.server) return '';
  const base = moshaf.server.endsWith('/') ? moshaf.server : `${moshaf.server}/`;
  return `${base}${String(surahNumber).padStart(3, '0')}.mp3`;
}

export interface QcomRawTimestamp {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
  segments?: unknown[];
}

export interface QcomChapterAudioResponse {
  audio_file?: {
    audio_url?: string;
    timestamps?: QcomRawTimestamp[];
  };
}

export function parseQuranComChapterAudio(
  reciterId: number,
  moshafId: number,
  surahNumber: number,
  totalAyahs: number,
  payload: QcomChapterAudioResponse | null | undefined
): SurahSyncTimeline | null {
  const file = payload?.audio_file;
  const rawTimestamps = file?.timestamps;
  if (!file?.audio_url || !Array.isArray(rawTimestamps) || rawTimestamps.length === 0) {
    return null;
  }

  let anySegments = false;
  const verses: VerseSyncTiming[] = [];

  for (const row of rawTimestamps) {
    if (!row || typeof row.verse_key !== 'string') continue;
    const [sStr, aStr] = row.verse_key.split(':');
    if (Number(sStr) !== surahNumber) continue;
    const ayahNumber = Number(aStr);
    if (!Number.isFinite(ayahNumber) || ayahNumber < 1) continue;

    const startMs = Math.max(0, Number(row.timestamp_from) || 0);
    const endMs = Math.max(startMs, Number(row.timestamp_to) || startMs);

    const parsedSegments: WordSegmentTimestamp[] = [];
    if (Array.isArray(row.segments)) {
      for (const seg of row.segments) {
        if (Array.isArray(seg) && seg.length >= 3) {
          const wordPosition = Number(seg[0]);
          const segStart = Number(seg[1]);
          const segEnd = Number(seg[2]);
          if (
            Number.isFinite(wordPosition) &&
            wordPosition >= 1 &&
            Number.isFinite(segStart) &&
            Number.isFinite(segEnd) &&
            segEnd >= segStart
          ) {
            parsedSegments.push({
              wordPosition,
              startMs: segStart,
              endMs: segEnd,
            });
          }
        }
      }
    }

    if (parsedSegments.length > 0) {
      anySegments = true;
    }

    verses.push({
      verseKey: `${surahNumber}:${ayahNumber}`,
      ayahNumber,
      startMs,
      endMs,
      segments: parsedSegments,
    });
  }

  verses.sort((a, b) => a.ayahNumber - b.ayahNumber);

  // Guard against incomplete partial recordings (e.g., mismatched Ayah 1 missing)
  if (verses.length === 0 || (totalAyahs > 0 && verses.length < Math.ceil(totalAyahs * 0.75))) {
    return null;
  }

  return {
    reciterId,
    moshafId,
    surahNumber,
    audioUrl: file.audio_url,
    source: anySegments ? 'qurancom-segments' : 'qurancom-verses',
    hasWordTiming: anySegments,
    verses,
  };
}

export interface Mp3QuranRawTimingRow {
  ayah: number;
  start_time: number;
  end_time: number;
}

export function parseMp3QuranAyahTiming(
  reciterId: number,
  moshafId: number,
  surahNumber: number,
  audioUrl: string,
  rows: Mp3QuranRawTimingRow[] | null | undefined
): SurahSyncTimeline | null {
  if (!audioUrl || !Array.isArray(rows) || rows.length === 0) return null;

  const verses: VerseSyncTiming[] = [];
  for (const row of rows) {
    if (!row || typeof row.ayah !== 'number' || row.ayah < 1) continue;
    const startMs = Math.max(0, Number(row.start_time) || 0);
    const endMs = Math.max(startMs, Number(row.end_time) || startMs);
    verses.push({
      verseKey: `${surahNumber}:${row.ayah}`,
      ayahNumber: row.ayah,
      startMs,
      endMs,
      segments: [],
    });
  }

  verses.sort((a, b) => a.ayahNumber - b.ayahNumber);
  if (verses.length === 0) return null;

  return {
    reciterId,
    moshafId,
    surahNumber,
    audioUrl,
    source: 'mp3quran-verses',
    hasWordTiming: false,
    verses,
  };
}

export function buildEstimatedSurahTimeline(
  reciterId: number,
  moshafId: number,
  surah: QuranSurah,
  audioUrl: string,
  durationSec: number
): SurahSyncTimeline | null {
  if (!audioUrl || !Number.isFinite(durationSec) || durationSec <= 0) return null;
  const ranges = computeAyahTimeRanges(surah.number, surah.ayahs, durationSec);
  if (ranges.length === 0) return null;

  return {
    reciterId,
    moshafId,
    surahNumber: surah.number,
    audioUrl,
    source: 'estimated-verses',
    hasWordTiming: false, // STRICTLY false: never fake/estimate word timing
    verses: ranges.map((r) => ({
      verseKey: `${surah.number}:${r.ayahNumber}`,
      ayahNumber: r.ayahNumber,
      startMs: Math.round(r.startSec * 1000),
      endMs: Math.round(r.endSec * 1000),
      segments: [],
    })),
  };
}

export interface ActiveSyncPosition {
  verseKey: string;
  ayahNumber: number;
  startMs: number;
  endMs: number;
  activeWordPosition?: number;
}

/**
 * Finds the active verse & (when verified segments exist) active word index
 * for a given playback position in milliseconds.
 */
export function findActiveSyncPosition(
  timeline: SurahSyncTimeline | null | undefined,
  currentTimeMs: number
): ActiveSyncPosition | null {
  if (!timeline || timeline.verses.length === 0) return null;
  const ms = Math.max(0, currentTimeMs);
  const verses = timeline.verses;

  // Before the first verse starts (e.g., Bismillah / Isti'adhah intro)
  if (ms < verses[0].startMs) {
    return null;
  }

  // Binary search for the last verse with startMs <= ms
  let lo = 0;
  let hi = verses.length - 1;
  let bestIdx = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (verses[mid].startMs <= ms) {
      bestIdx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const verse = verses[bestIdx];
  const nextVerse = verses[bestIdx + 1];

  // If beyond the end of the final verse
  if (!nextVerse && ms > verse.endMs + 250) {
    return {
      verseKey: verse.verseKey,
      ayahNumber: verse.ayahNumber,
      startMs: verse.startMs,
      endMs: verse.endMs,
    };
  }

  let activeWordPosition: number | undefined;
  if (timeline.hasWordTiming && verse.segments.length > 0) {
    for (const seg of verse.segments) {
      if (ms >= seg.startMs && ms < seg.endMs) {
        activeWordPosition = seg.wordPosition;
        break;
      }
    }
  }

  return {
    verseKey: verse.verseKey,
    ayahNumber: verse.ayahNumber,
    startMs: verse.startMs,
    endMs: verse.endMs,
    activeWordPosition,
  };
}

export function getVerseStartSeconds(
  timeline: SurahSyncTimeline | null | undefined,
  ayahNumber: number
): number | undefined {
  if (!timeline) return undefined;
  const match = timeline.verses.find((v) => v.ayahNumber === ayahNumber);
  if (!match) return undefined;
  return Math.max(0, match.startMs / 1000);
}

export function getAdjacentAyahNumber(
  surah: QuranSurah | null | undefined,
  currentAyah: number | undefined,
  delta: 1 | -1
): number | undefined {
  if (!surah || surah.ayahs.length === 0) return undefined;
  if (!currentAyah) return surah.ayahs[0].n;
  const idx = surah.ayahs.findIndex((a) => a.n === currentAyah);
  if (idx < 0) return surah.ayahs[0].n;
  const target = surah.ayahs[idx + delta];
  return target?.n;
}

export interface RepeatStepResult {
  action: 'none' | 'seek';
  seekToSec?: number;
}

export function evaluateRepeatStep(params: {
  mode: QuranRepeatMode;
  timeline: SurahSyncTimeline | null | undefined;
  currentTimeMs: number;
  targetAyahNumber?: number;
  rangeStartAyah?: number;
  rangeEndAyah?: number;
}): RepeatStepResult {
  const {mode, timeline, currentTimeMs, targetAyahNumber, rangeStartAyah, rangeEndAyah} = params;
  if (!timeline || timeline.verses.length === 0) return {action: 'none'};

  if (mode === 'verse' && targetAyahNumber) {
    const verse = timeline.verses.find((v) => v.ayahNumber === targetAyahNumber);
    if (verse && verse.endMs > verse.startMs && currentTimeMs >= verse.endMs - 40) {
      return {action: 'seek', seekToSec: verse.startMs / 1000};
    }
  }

  if (mode === 'range' && rangeStartAyah && rangeEndAyah) {
    const minAyah = Math.min(rangeStartAyah, rangeEndAyah);
    const maxAyah = Math.max(rangeStartAyah, rangeEndAyah);
    const startVerse = timeline.verses.find((v) => v.ayahNumber === minAyah);
    const endVerse = timeline.verses.find((v) => v.ayahNumber === maxAyah);
    if (
      startVerse &&
      endVerse &&
      endVerse.endMs > startVerse.startMs &&
      currentTimeMs >= endVerse.endMs - 40
    ) {
      return {action: 'seek', seekToSec: startVerse.startMs / 1000};
    }
  }

  return {action: 'none'};
}

export interface VerseWordToken {
  text: string;
  wordPosition?: number; // 1-based position matching Quran.com segments; undefined for standalone waqf symbols
}

const STANDALONE_QURAN_MARK_RE = /^[\u06D6-\u06ED\u06DE\u06E9\u08D4-\u08E1]+$/u;

/**
 * Splits Arabic Uthmani verse text into word tokens whose 1-based indices align
 * with Quran.com word-level timing segments (skipping standalone waqf symbols).
 */
export function tokenizeVerseForWordSync(text: string): VerseWordToken[] {
  const rawParts = text.trim().split(/\s+/).filter(Boolean);
  const tokens: VerseWordToken[] = [];
  let wordCounter = 0;

  for (const part of rawParts) {
    if (STANDALONE_QURAN_MARK_RE.test(part)) {
      tokens.push({text: part});
    } else {
      wordCounter += 1;
      tokens.push({text: part, wordPosition: wordCounter});
    }
  }
  return tokens;
}

export interface MushafSpreadPair {
  rightPage: number; // Odd page 1, 3, ..., 603 (first read page on RTL book right leaf)
  leftPage: number | null; // Even page 2, 4, ..., 604 (second page on RTL book left leaf)
  spreadNumber: number; // 1..302 matching quran2leaf.pdf page order
  totalSpreads: number;
}

export function getSpreadPagePair(pageNumber: number): MushafSpreadPair {
  const clamped = Math.max(1, Math.min(604, Math.trunc(pageNumber) || 1));
  const rightPage = clamped % 2 === 1 ? clamped : clamped - 1;
  const leftPage = rightPage + 1 <= 604 ? rightPage + 1 : null;
  return {
    rightPage,
    leftPage,
    spreadNumber: Math.ceil(rightPage / 2),
    totalSpreads: 302,
  };
}

export function isPageVisibleInLayout(
  targetPage: number,
  activePage: number,
  layoutMode: 'mushaf' | 'mushaf_spread' | 'surah'
): boolean {
  if (layoutMode === 'mushaf') {
    return targetPage === activePage;
  }
  if (layoutMode === 'mushaf_spread') {
    const spread = getSpreadPagePair(activePage);
    return targetPage === spread.rightPage || targetPage === spread.leftPage;
  }
  return true;
}

/**
 * Automatically chooses single-page view ('mushaf') when the Surah fits on 1 Madinah page
 * (e.g., Al-Fatihah, Abasa, Al-Ikhlas/Falaq/Nas) and two-page facing spread ('mushaf_spread')
 * when the Surah spans 2 or more pages (e.g., Al-Baqarah, Al-Kahf, Al-Mulk).
 */
export function getAutoMushafBookMode(
  surah: QuranSurah | null | undefined
): 'mushaf' | 'mushaf_spread' {
  if (!surah || !Array.isArray(surah.ayahs) || surah.ayahs.length === 0) {
    return 'mushaf';
  }
  const uniquePages = new Set<number>();
  for (const ayah of surah.ayahs) {
    uniquePages.add(ayah.p);
    if (uniquePages.size >= 2) {
      return 'mushaf_spread';
    }
  }
  return 'mushaf';
}

export interface HizbQuarterTarget {
  rubNumber: number; // 1..240
  quarterIndex: 0 | 1 | 2 | 3; // 0: start of Hizb, 1: 1/4, 2: 1/2, 3: 3/4
  labelAr: string;
  surah: number;
  surahName: string;
  ayah: number;
  page: number;
}

export interface HizbScheduleEntry {
  hizbNumber: number; // 1..60
  quarters: HizbQuarterTarget[];
}

export interface JuzScheduleEntry {
  juzNumber: number; // 1..30
  nameAr: string;
  startPage: number;
  hizbs: [HizbScheduleEntry, HizbScheduleEntry];
}

const QUARTER_LABELS_AR = [
  'بداية الحزب',
  'ربع الحزب',
  'نصف الحزب',
  'ثلاثة أرباع الحزب',
] as const;

/**
 * Builds the canonical 30-Juz × 60-Hizb × 4-Quarter schedule using offline quran-info.json ayahMeta.
 */
export function buildJuzHizbSchedule(
  surahs: QuranSurah[],
  quranInfo: QuranInfoData | null | undefined
): JuzScheduleEntry[] {
  const rubFirstTarget = new Map<
    number,
    {surah: number; surahName: string; ayah: number; page: number}
  >();

  if (surahs.length > 0 && quranInfo?.ayahMeta) {
    for (const surah of surahs) {
      for (const ayah of surah.ayahs) {
        const meta = quranInfo.ayahMeta[`${surah.number}:${ayah.n}`];
        const rub = meta?.[2];
        if (rub && !rubFirstTarget.has(rub)) {
          rubFirstTarget.set(rub, {
            surah: surah.number,
            surahName: surah.name,
            ayah: ayah.n,
            page: ayah.p,
          });
        }
      }
    }
  }

  return JUZ_NAMES.map((juzMeta) => {
    const juzNum = juzMeta.number;
    const buildHizb = (hizbNumber: number): HizbScheduleEntry => {
      const quarters: HizbQuarterTarget[] = ([0, 1, 2, 3] as const).map((quarterIndex) => {
        const rubNumber = (hizbNumber - 1) * 4 + quarterIndex + 1;
        const hit = rubFirstTarget.get(rubNumber);
        const fallbackPage = Math.max(1, Math.min(604, (juzNum - 1) * 20 + 2));
        return {
          rubNumber,
          quarterIndex,
          labelAr: QUARTER_LABELS_AR[quarterIndex],
          surah: hit?.surah ?? 1,
          surahName: hit?.surahName ?? '',
          ayah: hit?.ayah ?? 1,
          page: hit?.page ?? fallbackPage,
        };
      });
      return {hizbNumber, quarters};
    };

    const h1 = buildHizb((juzNum - 1) * 2 + 1);
    const h2 = buildHizb((juzNum - 1) * 2 + 2);
    return {
      juzNumber: juzNum,
      nameAr: juzMeta.nameAr,
      startPage: h1.quarters[0]?.page || 1,
      hizbs: [h1, h2],
    };
  });
}

// ---------------------------------------------------------------------------
// In-Memory + LocalStorage Timeline Cache & Fetcher
// ---------------------------------------------------------------------------

const memoryTimelineCache = new Map<string, SurahSyncTimeline>();
const inFlightTimelineRequests = new Map<string, Promise<SurahSyncTimeline | null>>();

function getTimelineCacheKey(
  reciterId: number,
  moshafId: number,
  surahNumber: number,
  preferOffline: boolean
): string {
  return `${reciterId}:${moshafId}:${surahNumber}:${preferOffline ? 'offline' : 'live'}`;
}

export async function fetchSurahSyncTimeline(params: {
  reciterId: number;
  moshaf: ReciterMoshaf | null | undefined;
  surah: QuranSurah;
  preferOfflineMp3Url?: string;
}): Promise<SurahSyncTimeline | null> {
  const {reciterId, moshaf, surah, preferOfflineMp3Url} = params;
  const moshafId = moshaf?.id || 0;
  const isOffline = Boolean(preferOfflineMp3Url);
  const key = getTimelineCacheKey(reciterId, moshafId, surah.number, isOffline);

  const memHit = memoryTimelineCache.get(key);
  if (memHit) return memHit;

  const pending = inFlightTimelineRequests.get(key);
  if (pending) return pending;

  const task = (async (): Promise<SurahSyncTimeline | null> => {
    // 1. Quran.com v4 verified word-level/verse-level timestamps (only when streaming live QCom URL)
    const qcomMap = !isOffline ? getQcomMapping(reciterId, moshafId) : null;
    if (qcomMap) {
      try {
        const res = await fetch(
          `https://api.quran.com/api/v4/chapter_recitations/${qcomMap.qcomId}/${surah.number}?segments=true`
        );
        if (res.ok) {
          const json = (await res.json()) as QcomChapterAudioResponse;
          const parsed = parseQuranComChapterAudio(
            reciterId,
            moshafId,
            surah.number,
            surah.ayahs.length,
            json
          );
          if (parsed) {
            memoryTimelineCache.set(key, parsed);
            return parsed;
          }
        }
      } catch {
        // fall through to MP3Quran verified verse timing
      }
    }

    // 2. MP3Quran verified per-Ayah timing matched strictly with MP3Quran CDN/cached MP3
    const mp3AudioUrl = preferOfflineMp3Url || getMp3QuranSurahUrl(moshaf, surah.number);
    if (moshafId > 0 && mp3AudioUrl) {
      try {
        const res = await fetch(
          `https://www.mp3quran.net/api/v3/ayat_timing?surah=${surah.number}&read=${moshafId}`
        );
        if (res.ok) {
          const rows = (await res.json()) as Mp3QuranRawTimingRow[];
          const parsed = parseMp3QuranAyahTiming(
            reciterId,
            moshafId,
            surah.number,
            mp3AudioUrl,
            rows
          );
          if (parsed) {
            memoryTimelineCache.set(key, parsed);
            return parsed;
          }
        }
      } catch {
        // offline or unsupported reciter timing
      }
    }

    return null;
  })();

  inFlightTimelineRequests.set(key, task);
  try {
    return await task;
  } finally {
    inFlightTimelineRequests.delete(key);
  }
}

export function clearTimelineMemoryCache(): void {
  memoryTimelineCache.clear();
}
