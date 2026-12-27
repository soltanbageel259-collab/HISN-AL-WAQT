import type {
  AyahReciterItem,
  QuranEditionItem,
  QuranFontItem,
  QuranScriptItem,
} from '../types';

const CHAPTER_CACHE_PREFIX = 'hisn_quran_chapter_v1:';
const memoryChapterCache = new Map<string, Record<number, string>>();
const loadedFontFamilies = new Set<string>();

export function normalizeChapterVerses(payload: unknown): Record<number, string> {
  const out: Record<number, string> = {};
  if (!payload || typeof payload !== 'object') return out;
  const obj = payload as Record<string, unknown>;

  const cleanText = (raw: unknown): string =>
    typeof raw === 'string' ? raw.replace(/[\u200E\u200F]/g, '').trim() : '';

  // fawazahmed0 chapter format: { chapter: [{ chapter, verse, text }] }
  if (Array.isArray(obj.chapter)) {
    for (const item of obj.chapter) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const num = Number(row.verse ?? row.id);
      const txt = cleanText(row.text);
      if (Number.isFinite(num) && num > 0 && txt) {
        out[num] = txt;
      }
    }
    return out;
  }

  // risanb chapter format: { id, verses: [{ id, text }] }
  if (Array.isArray(obj.verses)) {
    for (const item of obj.verses) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const num = Number(row.id ?? row.verse);
      const txt = cleanText(row.text);
      if (Number.isFinite(num) && num > 0 && txt) {
        out[num] = txt;
      }
    }
    return out;
  }

  return out;
}

function readCachedChapter(key: string): Record<number, string> | null {
  const mem = memoryChapterCache.get(key);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(`${CHAPTER_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<number, string>;
    if (parsed && typeof parsed === 'object') {
      memoryChapterCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return null;
}

function writeCachedChapter(key: string, map: Record<number, string>) {
  memoryChapterCache.set(key, map);
  try {
    // Keep localStorage trim (~25 most recent chapters)
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CHAPTER_CACHE_PREFIX)) keys.push(k);
    }
    if (keys.length >= 25) {
      localStorage.removeItem(keys[0]);
    }
    localStorage.setItem(`${CHAPTER_CACHE_PREFIX}${key}`, JSON.stringify(map));
  } catch {
    // ignore quota error
  }
}

export async function fetchChapterEditionMap(
  edition: QuranEditionItem,
  surahNumber: number
): Promise<Record<number, string>> {
  if (!edition.chapterUrl || edition.source === 'local') {
    return {};
  }
  const cacheKey = `ed:${edition.id}:${surahNumber}`;
  const cached = readCachedChapter(cacheKey);
  if (cached) return cached;

  const url = edition.chapterUrl.replace('{surah}', String(surahNumber));
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Edition fetch failed (${res.status})`);
  }
  const json = await res.json();
  const normalized = normalizeChapterVerses(json);
  if (Object.keys(normalized).length > 0) {
    writeCachedChapter(cacheKey, normalized);
  }
  return normalized;
}

export async function fetchChapterScriptMap(
  script: QuranScriptItem,
  surahNumber: number
): Promise<Record<number, string>> {
  if (!script.chapterUrl || script.source === 'local') {
    return {};
  }
  const cacheKey = `sc:${script.id}:${surahNumber}`;
  const cached = readCachedChapter(cacheKey);
  if (cached) return cached;

  const url = script.chapterUrl.replace('{surah}', String(surahNumber));
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Script fetch failed (${res.status})`);
  }
  const json = await res.json();
  const normalized = normalizeChapterVerses(json);
  if (Object.keys(normalized).length > 0) {
    writeCachedChapter(cacheKey, normalized);
  }
  return normalized;
}

export async function ensureQuranFontLoaded(font: QuranFontItem): Promise<string> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') {
    return font.family;
  }
  if (loadedFontFamilies.has(font.family)) {
    return font.family;
  }
  const sources: string[] = [];
  if (font.woff2) sources.push(`url("${font.woff2}") format("woff2")`);
  if (font.ttf) sources.push(`url("${font.ttf}") format("truetype")`);
  if (sources.length === 0) return font.family;

  const face = new FontFace(font.family, sources.join(', '));
  await face.load();
  document.fonts.add(face);
  loadedFontFamilies.add(font.family);
  return font.family;
}

export function buildAyahAudioUrlFromTemplate(
  reciterOrFolder: AyahReciterItem | string,
  surahNumber: number,
  ayahNumber: number
): string {
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  if (typeof reciterOrFolder === 'string') {
    const folder = reciterOrFolder.trim() || 'Alafasy_128kbps';
    if (folder.includes('{surah:03d}')) {
      return folder.replace('{surah:03d}', s).replace('{ayah:03d}', a);
    }
    return `https://everyayah.com/data/${folder}/${s}${a}.mp3`;
  }
  return reciterOrFolder.urlTemplate
    .replace('{surah:03d}', s)
    .replace('{ayah:03d}', a);
}
