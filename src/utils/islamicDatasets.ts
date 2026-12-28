import type {DhikrItem, HisnRawEntry, QuranSurah} from '../types';

export interface HisnChapterSummary {
  chapterId: number;
  titleAr: string;
  count: number;
}

export function cleanAdhkarArabicText(raw: string): string {
  if (!raw) return '';
  let t = raw
    .replace(/بِفَضْلِكِ/g, 'بِفَضْلِكَ')
    .replace(/نَبَيِّنَا/g, 'نَبِيِّنَا')
    .replace(/سُبُّوُحٌ|سُبوحٌ/g, 'سُبُّوحٌ')
    .replace(/فَـكُفُّوا\s+صِبْيانَـكُم/g, 'فَكُفُّوا صِبْيَانَكُمْ')
    .replace(/صلى الله عليه و\s*سلم/g, 'ﷺ')
    .replace(/\u0640+/g, '')
    .replace(/\(\(|\)\)|\[|\]/g, '')
    .replace(/\(\s*([^()]+?)\s*\)/g, (_, inner: string) => ` ${inner.trim()} `)
    .replace(/[()]/g, '')
    .replace(/\.{2,}/g, '،')
    .replace(/\s+/g, ' ')
    .replace(/\s+([،؛:.!؟])/g, '$1')
    .replace(/([،؛:])([^\s»﴾])/g, '$1 $2')
    .replace(/،\s*\./g, '.')
    .replace(/\.\s*\./g, '.')
    .trim();
  return t;
}

export function mapHisnJsonToDhikrItems(entries: HisnRawEntry[]): DhikrItem[] {
  return entries
    .filter((entry) => Boolean(entry && entry.id && entry.arabic))
    .map((entry) => ({
      id: entry.id,
      category: entry.category,
      arabic: cleanAdhkarArabicText(entry.arabic),
      translationEn:
        entry.translationEn?.trim() ||
        `Hisn al-Muslim · ${entry.chapterTitleEn || entry.chapterTitleAr}`,
      translations: entry.translationTr?.trim()
        ? {tr: entry.translationTr.trim()}
        : undefined,
      source: cleanAdhkarArabicText(entry.source || `حصن المسلم · ${entry.chapterTitleAr}`),
      authenticity: 'حصن المسلم (سعيد بن وهف القحطاني)',
      reviewed: true,
      repeatHint: entry.repeatHint,
      repeatCount: entry.repeatCount,
      chapterId: entry.chapterId,
      chapterTitleAr: entry.chapterTitleAr
        ? cleanAdhkarArabicText(entry.chapterTitleAr)
        : entry.chapterTitleAr,
      audioUrl: entry.audioUrl,
    }));
}

export function buildSequentialDhikrQueue(items: DhikrItem[]): DhikrItem[] {
  return items.filter((item) => item.reviewed && Boolean(item.audioUrl));
}

export function mergeFullAdhkarCatalog(
  baseCatalog: DhikrItem[],
  hisnItems: DhikrItem[]
): DhikrItem[] {
  const byId = new Map<string, DhikrItem>();
  for (const item of baseCatalog) {
    if (item && item.id) {
      byId.set(item.id, {...item, arabic: cleanAdhkarArabicText(item.arabic)});
    }
  }
  for (const item of hisnItems) {
    if (item && item.id && !byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

export function extractHisnChapters(items: DhikrItem[]): HisnChapterSummary[] {
  const map = new Map<number, HisnChapterSummary>();
  for (const item of items) {
    if (typeof item.chapterId === 'number' && item.chapterTitleAr) {
      const existing = map.get(item.chapterId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(item.chapterId, {
          chapterId: item.chapterId,
          titleAr: item.chapterTitleAr,
          count: 1,
        });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.chapterId - b.chapterId);
}

export function findMushafPageTarget(
  surahs: QuranSurah[],
  pageNumber: number
): {surah: number; ayah: number} | null {
  if (!Number.isFinite(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    return null;
  }
  const targetPage = Math.trunc(pageNumber);
  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      if (ayah.p === targetPage) {
        return {surah: surah.number, ayah: ayah.n};
      }
    }
  }
  return null;
}

export function findJuzTarget(
  surahs: QuranSurah[],
  juzNumber: number
): {surah: number; ayah: number} | null {
  if (!Number.isFinite(juzNumber) || juzNumber < 1 || juzNumber > 30) {
    return null;
  }
  const targetJuz = Math.trunc(juzNumber);
  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      if (ayah.j === targetJuz) {
        return {surah: surah.number, ayah: ayah.n};
      }
    }
  }
  return null;
}
