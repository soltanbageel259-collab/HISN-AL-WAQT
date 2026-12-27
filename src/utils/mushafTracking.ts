import type {QuranAyah} from '../types';

const BASMALAH_PREFIX_RE =
  /^ب[\u064B-\u065F\u0670]*س[\u064B-\u065F\u06E1]*م[\u064B-\u065F]*\s+[\u0671\u0627]?[\u064B-\u065F\u06EC]*ل[\u064B-\u065F]*ل[\u064B-\u065F\u0670]*ه[\u064B-\u065F]*\s+[\u0671\u0627]لر[\u064B-\u065F]*ح[\u064B-\u065F\u06E1]*م[\u064B-\u065F\u0670]*ن[\u064B-\u065F]*\s+[\u0671\u0627]لر[\u064B-\u065F]*ح[\u064B-\u065F]*ي[\u064B-\u065F]*م[\u064B-\u065F]*\s*/u;

export function stripLeadingBasmalah(
  surahNumber: number,
  ayahNumber: number,
  text: string
): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) {
    return text;
  }
  const stripped = text.replace(BASMALAH_PREFIX_RE, '').trim();
  return stripped.length > 0 ? stripped : text;
}

export interface AyahTimeRange {
  ayahNumber: number;
  startSec: number;
  endSec: number;
}

/**
 * Proportionally maps each Ayah in a Surah onto [0, durationSec] using
 * its stripped Uthmani text length (weighted slightly for minimum readability).
 */
export function computeAyahTimeRanges(
  surahNumber: number,
  ayahs: QuranAyah[],
  durationSec: number
): AyahTimeRange[] {
  if (!ayahs.length || !Number.isFinite(durationSec) || durationSec <= 0) {
    return [];
  }

  const weights = ayahs.map((a) => {
    const clean = stripLeadingBasmalah(surahNumber, a.n, a.t);
    return Math.max(12, clean.length);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

  let cursor = 0;
  return ayahs.map((a, idx) => {
    const span = (weights[idx] / totalWeight) * durationSec;
    const startSec = cursor;
    const endSec = idx === ayahs.length - 1 ? durationSec : cursor + span;
    cursor = endSec;
    return {
      ayahNumber: a.n,
      startSec,
      endSec,
    };
  });
}

export function findActiveAyahAtTime(
  ranges: AyahTimeRange[],
  currentTimeSec: number
): number | undefined {
  if (!ranges.length) return undefined;
  const clamped = Math.max(0, currentTimeSec);
  for (const r of ranges) {
    if (clamped >= r.startSec && clamped < r.endSec) {
      return r.ayahNumber;
    }
  }
  return ranges[ranges.length - 1]?.ayahNumber;
}

export interface MushafPageGroup {
  pageNumber: number;
  juzNumber: number;
  ayahs: QuranAyah[];
}

export function groupAyahsByMushafPage(ayahs: QuranAyah[]): MushafPageGroup[] {
  const pages: MushafPageGroup[] = [];
  for (const ayah of ayahs) {
    const last = pages[pages.length - 1];
    if (!last || last.pageNumber !== ayah.p) {
      pages.push({
        pageNumber: ayah.p,
        juzNumber: ayah.j,
        ayahs: [ayah],
      });
    } else {
      last.ayahs.push(ayah);
    }
  }
  return pages;
}
