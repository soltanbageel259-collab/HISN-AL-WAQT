import type {QuranAyah, QuranSurah} from '../types';

export interface QpcWord {
  id: number;
  position: number;
  line_number: number;
  page_number: number;
  code_v2: string;
  text_uthmani: string;
  char_type_name: 'word' | 'end' | string;
}

export interface QpcVerse {
  verse_key: string;
  verse_number: number;
  page_number: number;
  juz_number: number;
  hizb_number?: number;
  words: QpcWord[];
}

export interface QpcWordWithVerse extends QpcWord {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
}

export interface QpcLineGroup {
  lineNumber: number;
  words: QpcWordWithVerse[];
  surahHeaderSurahNumber?: number;
  showBismillah?: boolean;
  isCentered: boolean;
}

export interface MushafPageSurahSegment {
  surah: QuranSurah;
  ayahs: QuranAyah[];
  startsAtAyahOne: boolean;
}

export interface JuzEntry {
  number: number;
  nameAr: string;
}

export const JUZ_NAMES: JuzEntry[] = [
  {number: 1, nameAr: 'آلم'},
  {number: 2, nameAr: 'سيقول'},
  {number: 3, nameAr: 'تلك الرسل'},
  {number: 4, nameAr: 'لن تنالوا'},
  {number: 5, nameAr: 'والمحصنات'},
  {number: 6, nameAr: 'لا يحب الله'},
  {number: 7, nameAr: 'وإذا سمعوا'},
  {number: 8, nameAr: 'ولو أننا'},
  {number: 9, nameAr: 'قال الملأ'},
  {number: 10, nameAr: 'واعلموا'},
  {number: 11, nameAr: 'يعتذرون'},
  {number: 12, nameAr: 'وما من دابة'},
  {number: 13, nameAr: 'وما أبرئ'},
  {number: 14, nameAr: 'ربما'},
  {number: 15, nameAr: 'سبحان الذي'},
  {number: 16, nameAr: 'قال ألم'},
  {number: 17, nameAr: 'اقترب للناس'},
  {number: 18, nameAr: 'قد أفلح'},
  {number: 19, nameAr: 'وقال الذين'},
  {number: 20, nameAr: 'أمن خلق'},
  {number: 21, nameAr: 'اتل ما أوحي'},
  {number: 22, nameAr: 'ومن يقنت'},
  {number: 23, nameAr: 'وما لي'},
  {number: 24, nameAr: 'فمن أظلم'},
  {number: 25, nameAr: 'إليه يرد'},
  {number: 26, nameAr: 'حم'},
  {number: 27, nameAr: 'قال فما خطبكم'},
  {number: 28, nameAr: 'قد سمع الله'},
  {number: 29, nameAr: 'تبارك الذي'},
  {number: 30, nameAr: 'عمّ'},
];

export function parseVerseKey(verseKey: string): {surahNumber: number; ayahNumber: number} {
  const [s, a] = verseKey.split(':');
  return {
    surahNumber: Number(s) || 1,
    ayahNumber: Number(a) || 1,
  };
}

/**
 * Groups QPC V2 words into their exact 15-line Madinah Mushaf lines,
 * inserting Surah cartouche header & Bismillah triggers right before lines
 * that begin Ayah 1 of a Surah (matching Quran.com's ReadingView).
 */
export function groupQpcVersesByLine(
  verses: QpcVerse[],
  pageNumber: number
): QpcLineGroup[] {
  const lineMap = new Map<number, QpcWordWithVerse[]>();

  for (const verse of verses) {
    const {surahNumber, ayahNumber} = parseVerseKey(verse.verse_key);
    for (const word of verse.words) {
      const ln = word.line_number;
      const list = lineMap.get(ln) || [];
      list.push({
        ...word,
        verseKey: verse.verse_key,
        surahNumber,
        ayahNumber,
      });
      lineMap.set(ln, list);
    }
  }

  const lineNumbers = Array.from(lineMap.keys()).sort((a, b) => a - b);
  return lineNumbers.map((lineNumber) => {
    const words = lineMap.get(lineNumber) || [];
    const firstWord = words[0];
    const isFirstWordOfSurah = Boolean(
      firstWord && firstWord.ayahNumber === 1 && firstWord.position === 1
    );
    const surahHeaderSurahNumber = isFirstWordOfSurah ? firstWord.surahNumber : undefined;
    const showBismillah = Boolean(
      surahHeaderSurahNumber && surahHeaderSurahNumber !== 1 && surahHeaderSurahNumber !== 9
    );

    // Pages 1 & 2 (Al-Fatihah & Al-Baqarah opening) and short lines (< 5 words) are centered
    const isCentered = pageNumber <= 2 || words.length <= 4;

    return {
      lineNumber,
      words,
      surahHeaderSurahNumber,
      showBismillah,
      isCentered,
    };
  });
}

/**
 * Extracts all Surah segments belonging to a canonical Madinah Mushaf page (1..604)
 * directly from local quran.json (supports multi-Surah pages like Page 604 cleanly).
 */
export function getSegmentsForMushafPage(
  surahs: QuranSurah[],
  pageNumber: number
): MushafPageSurahSegment[] {
  const segments: MushafPageSurahSegment[] = [];
  for (const surah of surahs) {
    const ayahs = surah.ayahs.filter((a) => a.p === pageNumber);
    if (ayahs.length > 0) {
      segments.push({
        surah,
        ayahs,
        startsAtAyahOne: ayahs[0].n === 1,
      });
    }
  }
  return segments;
}

export function getFirstPageOfSurah(surah: QuranSurah | null | undefined): number {
  return surah?.ayahs[0]?.p || 1;
}

export function getPageMetaSummary(
  surahs: QuranSurah[],
  pageNumber: number
): {pageNumber: number; juzNumber: number; primarySurah: QuranSurah | null} {
  const segments = getSegmentsForMushafPage(surahs, pageNumber);
  const firstSegment = segments[0] || null;
  return {
    pageNumber,
    juzNumber: firstSegment?.ayahs[0]?.j || 1,
    primarySurah: firstSegment?.surah || surahs[0] || null,
  };
}

const loadedQpcFonts = new Map<number, Promise<boolean>>();
const readyQpcFontPages = new Set<number>();
const failedQpcFontPages = new Set<number>();
let surahNamesFontPromise: Promise<boolean> | null = null;
let surahNamesFontReady = false;

export function getQpcFontFamily(pageNumber: number): string {
  return `QPC_V2_p${pageNumber}`;
}

export function isQpcFontLoaded(pageNumber: number): boolean {
  return readyQpcFontPages.has(pageNumber);
}

export function hasQpcFontFailed(pageNumber: number): boolean {
  return failedQpcFontPages.has(pageNumber);
}

export function isSurahNamesFontLoaded(): boolean {
  if (surahNamesFontReady) return true;
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      if (document.fonts.check('24px SurahNames', '001surah')) {
        surahNamesFontReady = true;
        return true;
      }
    } catch {
      // ignore check error
    }
  }
  return false;
}

export function ensureSurahNamesFontLoaded(): Promise<boolean> {
  if (surahNamesFontReady) return Promise.resolve(true);
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') {
    return Promise.resolve(false);
  }
  if (surahNamesFontPromise) return surahNamesFontPromise;

  surahNamesFontPromise = (async () => {
    try {
      if (document.fonts) {
        const already = Array.from(document.fonts).find(
          (f) => f.family.replace(/['"]/g, '') === 'SurahNames' && f.status === 'loaded'
        );
        if (already) {
          surahNamesFontReady = true;
          return true;
        }
      }
      const face = new FontFace('SurahNames', 'url("/fonts/sura_names.woff2") format("woff2")', {
        display: 'block',
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
      surahNamesFontReady = true;
      return true;
    } catch {
      try {
        await document.fonts.load('24px SurahNames', '001surah');
        surahNamesFontReady = true;
        return true;
      } catch {
        return false;
      }
    }
  })();

  return surahNamesFontPromise;
}

export function loadQpcPageFont(pageNumber: number): Promise<boolean> {
  if (readyQpcFontPages.has(pageNumber)) return Promise.resolve(true);
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') {
    failedQpcFontPages.add(pageNumber);
    return Promise.resolve(false);
  }
  const existing = loadedQpcFonts.get(pageNumber);
  if (existing) return existing;

  const fontFamily = getQpcFontFamily(pageNumber);
  const urls =
    pageNumber <= 2
      ? [`/fonts/qpc-v2/p${pageNumber}.woff2`]
      : [
          `https://raw.githubusercontent.com/quran/quran.com-frontend-next/production/public/fonts/quran/hafs/v2/woff2/p${pageNumber}.woff2`,
          `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${pageNumber}.woff2`,
        ];

  const promise = (async () => {
    for (const url of urls) {
      try {
        const face = new FontFace(fontFamily, `url("${url}") format("woff2")`, {
          display: 'block',
        });
        const loaded = await face.load();
        document.fonts.add(loaded);
        readyQpcFontPages.add(pageNumber);
        failedQpcFontPages.delete(pageNumber);
        return true;
      } catch {
        // try next mirror
      }
    }
    failedQpcFontPages.add(pageNumber);
    return false;
  })();

  loadedQpcFonts.set(pageNumber, promise);
  return promise;
}
