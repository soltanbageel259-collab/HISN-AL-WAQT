import type {DhikrItem} from '../types';

export type AdhkarReciterMode = 'item' | 'chapter_map' | 'quranic_reciter';

export interface AdhkarReciter {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  sourceNameAr: string;
  sourceNameEn: string;
  sourcePageUrl?: string;
  licenseNoteAr: string;
  licenseNoteEn: string;
  scopeNoteAr: string;
  scopeNoteEn: string;
  mode: AdhkarReciterMode;
  mapUrl?: string;
  quranUrlTemplate?: string;
  previewUrl: string;
  previewLabelAr: string;
  previewLabelEn: string;
}

export interface AdhkarChapterMapEntry {
  ihOrder: number;
  ihTitle: string;
  url: string;
  size?: string;
  scope: 'chapter';
}

export interface AdhkarChapterAudioMap {
  reciterId: string;
  nameAr: string;
  nameEn: string;
  sourcePageUrl: string;
  sourceApiUrl?: string;
  sourceNameAr: string;
  sourceNameEn: string;
  licenseNoteAr: string;
  licenseNoteEn: string;
  scopeNoteAr: string;
  scopeNoteEn: string;
  totalExtractedAttachments?: number;
  fullBookUrl?: string;
  fullBookSize?: string;
  introUrl?: string;
  previewUrl: string;
  previewLabelAr: string;
  matchedChapterCount: number;
  chapters: Record<string, AdhkarChapterMapEntry>;
}

export type AdhkarReciterMapsById = Record<string, AdhkarChapterAudioMap | undefined>;

export interface ResolvedAdhkarAudio {
  url: string;
  scope: 'item' | 'chapter';
  reciterId: string;
  reciterNameAr: string;
  reciterNameEn: string;
  chapterTitle?: string;
}

export const DEFAULT_ADHKAR_RECITER_ID = 'hamad_alduraihim';
export const DEFAULT_QURANIC_DUA_RECITER_ID = 'alafasy_quran';

export const ADHKAR_PLAYBACK_RATES: readonly (0.75 | 1 | 1.25 | 1.5)[] = [0.75, 1, 1.25, 1.5];

function makeQuranicReciter(opts: {
  id: string;
  nameAr: string;
  nameEn: string;
  folder: string;
  bitrate: string;
}): AdhkarReciter {
  const tpl = `https://everyayah.com/data/${opts.folder}/{surah:03d}{ayah:03d}.mp3`;
  return {
    id: opts.id,
    nameAr: `${opts.nameAr} (الأدعية القرآنية)`,
    nameEn: `${opts.nameEn} (Quranic Duas)`,
    descriptionAr: `تلاوة صافية تماماً بدون أي مؤثرات خلفية أو أصوات عصافير (${opts.bitrate}) للأدعية القرآنية المأثورة.`,
    descriptionEn: `Clean voice-only recitation (${opts.bitrate}) with zero background effects for verified Quranic duas.`,
    sourceNameAr: 'موقع EveryAyah لتلاوات القرآن الكريم',
    sourceNameEn: 'EveryAyah.com',
    sourcePageUrl: 'https://everyayah.com/',
    licenseNoteAr: 'متاح للاستماع والتذكير الدعوي غير التجاري مع ذكر المصدر (EveryAyah).',
    licenseNoteEn: 'Available for non-commercial listening and remembrance with attribution to EveryAyah.com.',
    scopeNoteAr: 'يشمل جميع الآيات والأدعية القرآنية الـ 24 داخل قسم الأذكار بصوت الشيخ المختار فقط دون استبدال.',
    scopeNoteEn: 'Covers all 24 Quranic dua verses in the Adhkar section strictly in the selected Sheikh’s voice.',
    mode: 'quranic_reciter',
    quranUrlTemplate: tpl,
    previewUrl: `https://everyayah.com/data/${opts.folder}/002201.mp3`,
    previewLabelAr: `معاينة: ربنا آتنا في الدنيا حسنة — ${opts.nameAr}`,
    previewLabelEn: `Preview: Rabbana atina (2:201) — ${opts.nameEn}`,
  };
}

/**
 * Extensible registry of Adhkar reciters/voices.
 * Adding any future Sheikh here (with `mode: 'chapter_map'`, `'quranic_reciter'`,
 * or `'item'`) makes them appear automatically in the single «اختيار صوت الشيخ»
 * selector without adding new buttons or modifying the Adhkar system.
 */
export const ADHKAR_RECITERS: AdhkarReciter[] = [
  {
    id: 'hamad_alduraihim',
    nameAr: 'الشيخ حمد الدريهم (أذكار حصن المسلم الفردية)',
    nameEn: 'Sheikh Hamad Al-Duraihim (Individual HD Clips)',
    descriptionAr:
      'تسجيلات كتاب حصن المسلم مقطّعة لكل ذكر على حدة بجودة عالية (144–339 kbps) بدلاً من تسجيلات الأبواب الطويلة (64 kbps).',
    descriptionEn:
      'Individual per-dhikr recordings of Hisn al-Muslim at 144–339 kbps, replacing the older 64 kbps chapter-level recordings.',
    sourceNameAr: 'مستودع rn0x/Adhkar-json (حصن المسلم)',
    sourceNameEn: 'rn0x/Adhkar-json (Hisn al-Muslim)',
    sourcePageUrl: 'https://github.com/rn0x/Adhkar-json',
    licenseNoteAr:
      'مكتبة صوتية من كتاب حصن المسلم بصوت الشيخ حمد الدريهم — للاستخدام الدعوي والتعليمي غير التجاري مع ذكر المصدر.',
    licenseNoteEn:
      'Hisn al-Muslim audio recited by Sheikh Hamad Al-Duraihim for non-commercial da’wah/educational use with attribution.',
    scopeNoteAr:
      '331 تسجيلاً فردياً مباشراً لأذكار حصن المسلم اليومية بجودة 144–339 kbps — وللأدعية القرآنية الـ 24 خانة مستقلة لا تتغير عند اختيار شيخ الأذكار.',
    scopeNoteEn:
      '331 dedicated individual clips for daily Hisn al-Muslim Adhkar at 144–339 kbps — Quranic duas have their own independent reciter slot.',
    mode: 'item',
    previewUrl: 'https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/77.mp3',
    previewLabelAr: 'معاينة: أذكار الصباح (أصبحنا وأصبح الملك لله) — الشيخ حمد الدريهم',
    previewLabelEn: 'Preview: Morning Adhkar — Sheikh Hamad Al-Duraihim',
  },
  {
    id: 'sulaiman_alshwehi',
    nameAr: 'الشيخ سليمان بن محمد الشويهي (حصن المسلم كاملاً)',
    nameEn: 'Sheikh Sulaiman Al-Shwehi (Complete Hisn al-Muslim)',
    descriptionAr:
      'قراءة صوتية متميزة وصافية لأبواب كتاب حصن المسلم من أذكار الكتاب والسنة بصوت الشيخ سليمان الشويهي (مقسمة على الأبواب).',
    descriptionEn:
      'Clean chapter-by-chapter audio reading of Hisn al-Muslim recited by Sheikh Sulaiman Al-Shwehi from IslamHouse.',
    sourceNameAr: 'موقع دار الإسلام (IslamHouse)',
    sourceNameEn: 'IslamHouse.com',
    sourcePageUrl: 'https://islamhouse.com/ar/audios/2799103/',
    licenseNoteAr:
      'مكتبة صوتية دعوية من موقع دار الإسلام (IslamHouse) — للاستخدام غير التجاري مع ذكر المصدر.',
    licenseNoteEn:
      'Non-commercial da’wah audio library from IslamHouse.com with attribution.',
    scopeNoteAr:
      '131 باباً مطابقاً من أصل 132 (321 ذكراً متوفراً) بصوت الشيخ سليمان الشويهي — تسجيل الباب كاملاً دون استبدال.',
    scopeNoteEn:
      '131 matched chapters out of 132 (321 daily Adhkar items) strictly in Sheikh Sulaiman Al-Shwehi’s voice.',
    mode: 'chapter_map',
    mapUrl: '/data/sulaiman-alshwehi-map.json',
    previewUrl:
      'https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/Hisn_Almuslim/Hisn_Almuslim_AlShwehi/ar_029_Hisn_Almuslim_Alshwehi.mp3',
    previewLabelAr: 'معاينة: أذكار الصباح والمساء — الشيخ سليمان الشويهي',
    previewLabelEn: 'Preview: Morning & Evening Adhkar — Sheikh Sulaiman Al-Shwehi',
  },
  {
    id: 'faris_abbad',
    nameAr: 'الشيخ فارس عباد (مختارات حصن المسلم)',
    nameEn: 'Sheikh Faris Abbad (Hisn al-Muslim Selection)',
    descriptionAr:
      'قراءة صوتية نديّة ومختارة من أبواب كتاب حصن المسلم بصوت القارئ فارس عباد (46 باباً مقسمة على الأبواب).',
    descriptionEn:
      'Melodious selected chapter recordings from Hisn al-Muslim recited by Sheikh Faris Abbad from IslamHouse.',
    sourceNameAr: 'موقع دار الإسلام (IslamHouse)',
    sourceNameEn: 'IslamHouse.com',
    sourcePageUrl: 'https://islamhouse.com/ar/audios/289563/',
    licenseNoteAr:
      'مكتبة صوتية دعوية من موقع دار الإسلام (IslamHouse) — للاستخدام غير التجاري مع ذكر المصدر.',
    licenseNoteEn:
      'Non-commercial da’wah audio library from IslamHouse.com with attribution.',
    scopeNoteAr:
      '46 باباً مطابقاً من أصل 132 (139 ذكراً متوفراً) بصوت الشيخ فارس عباد — يُعرض الباقي غير متوفر دون استبدال.',
    scopeNoteEn:
      '46 matched chapters out of 132 (139 daily Adhkar items) in Sheikh Faris Abbad’s voice; missing chapters stay strictly unmarked.',
    mode: 'chapter_map',
    mapUrl: '/data/faris-abbad-map.json',
    previewUrl:
      'https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/Hisn_Almuslim/Hisn_Almuslim_Faris/ar_11_Hisn_Almuslim_Faris_Abbad.mp3',
    previewLabelAr: 'معاينة: أذكار الصباح والمساء — الشيخ فارس عباد',
    previewLabelEn: 'Preview: Morning & Evening Adhkar — Sheikh Faris Abbad',
  },
  makeQuranicReciter({
    id: 'alafasy_quran',
    nameAr: 'الشيخ مشاري راشد العفاسي',
    nameEn: 'Sheikh Mishary Rashid Alafasy',
    folder: 'Alafasy_128kbps',
    bitrate: '128 kbps',
  }),
  makeQuranicReciter({
    id: 'husary_quran',
    nameAr: 'الشيخ محمود خليل الحصري',
    nameEn: 'Sheikh Mahmoud Khalil Al-Husary',
    folder: 'Husary_128kbps',
    bitrate: '128 kbps',
  }),
  makeQuranicReciter({
    id: 'minshawy_quran',
    nameAr: 'الشيخ محمد صديق المنشاوي',
    nameEn: 'Sheikh Muhammad Siddiq Al-Minshawi',
    folder: 'Minshawy_Murattal_128kbps',
    bitrate: '128 kbps',
  }),
  makeQuranicReciter({
    id: 'abdulbasit_quran',
    nameAr: 'الشيخ عبد الباسط عبد الصمد',
    nameEn: 'Sheikh Abdul Basit Abdus Samad',
    folder: 'Abdul_Basit_Murattal_192kbps',
    bitrate: '192 kbps',
  }),
  makeQuranicReciter({
    id: 'sudais_quran',
    nameAr: 'الشيخ عبد الرحمن السديس',
    nameEn: 'Sheikh Abdurrahman As-Sudais',
    folder: 'Abdurrahmaan_As-Sudais_192kbps',
    bitrate: '192 kbps',
  }),
  makeQuranicReciter({
    id: 'shuraim_quran',
    nameAr: 'الشيخ سعود الشريم',
    nameEn: 'Sheikh Saud Al-Shuraim',
    folder: 'Saood_ash-Shuraym_128kbps',
    bitrate: '128 kbps',
  }),
  makeQuranicReciter({
    id: 'yasser_dosari_quran',
    nameAr: 'الشيخ ياسر الدوسري',
    nameEn: 'Sheikh Yasser Al-Dosari',
    folder: 'Yasser_Ad-Dussary_128kbps',
    bitrate: '128 kbps',
  }),
  makeQuranicReciter({
    id: 'nasser_qatami_quran',
    nameAr: 'الشيخ ناصر القطامي',
    nameEn: 'Sheikh Nasser Al-Qatami',
    folder: 'Nasser_Alqatami_128kbps',
    bitrate: '128 kbps',
  }),
];

export function isQuranicDuaItem(item: DhikrItem): boolean {
  return Boolean(
    item.surahRef &&
      typeof item.surahRef.surah === 'number' &&
      typeof item.surahRef.ayah === 'number'
  );
}

export function getAdhkarReciter(reciterId?: string): AdhkarReciter {
  if (!reciterId) return ADHKAR_RECITERS[0];
  return ADHKAR_RECITERS.find((r) => r.id === reciterId) || ADHKAR_RECITERS[0];
}

export function getGeneralAdhkarReciter(reciterId?: string): AdhkarReciter {
  const found = reciterId ? ADHKAR_RECITERS.find((r) => r.id === reciterId) : undefined;
  if (found && found.mode !== 'quranic_reciter') return found;
  return (
    ADHKAR_RECITERS.find((r) => r.mode !== 'quranic_reciter') || ADHKAR_RECITERS[0]
  );
}

export function getQuranicDuaReciter(reciterId?: string): AdhkarReciter {
  const found = reciterId ? ADHKAR_RECITERS.find((r) => r.id === reciterId) : undefined;
  if (found && found.mode === 'quranic_reciter') return found;
  return (
    ADHKAR_RECITERS.find((r) => r.id === DEFAULT_QURANIC_DUA_RECITER_ID) ||
    ADHKAR_RECITERS.find((r) => r.mode === 'quranic_reciter') ||
    ADHKAR_RECITERS[0]
  );
}

function formatSurahAyahTemplate(template: string, surah: number, ayah: number): string {
  const s = String(surah).padStart(3, '0');
  const a = String(ayah).padStart(3, '0');
  return template.replace('{surah:03d}', s).replace('{ayah:03d}', a);
}

/**
 * Strictly resolves audio for a given dhikr using ONLY the selected Sheikh.
 * When `quranicReciterId` is provided, Quranic dua verses (surahRef) use the
 * independent Quranic Dua reciter while daily Adhkar use `reciterId`, so
 * changing one slot never overrides the other.
 * NEVER falls back to another Sheikh or default audio when unavailable.
 */
export function resolveAdhkarAudio(
  item: DhikrItem,
  reciterId: string | undefined,
  mapsByReciter: AdhkarReciterMapsById,
  quranicReciterId?: string
): ResolvedAdhkarAudio | null {
  const reciter =
    quranicReciterId !== undefined
      ? isQuranicDuaItem(item)
        ? getQuranicDuaReciter(quranicReciterId)
        : getGeneralAdhkarReciter(reciterId)
      : getAdhkarReciter(reciterId);

  if (reciter.mode === 'quranic_reciter') {
    if (
      !reciter.quranUrlTemplate ||
      !item.surahRef ||
      typeof item.surahRef.surah !== 'number' ||
      typeof item.surahRef.ayah !== 'number'
    ) {
      return null;
    }
    return {
      url: formatSurahAyahTemplate(
        reciter.quranUrlTemplate,
        item.surahRef.surah,
        item.surahRef.ayah
      ),
      scope: 'item',
      reciterId: reciter.id,
      reciterNameAr: reciter.nameAr,
      reciterNameEn: reciter.nameEn,
    };
  }

  if (reciter.mode === 'item') {
    const url = item.audioUrl?.trim();
    if (!url) return null;
    if (url.includes('everyayah.com/data/Alafasy_128kbps/')) {
      return {
        url,
        scope: 'item',
        reciterId: 'alafasy_quran',
        reciterNameAr: 'الشيخ مشاري راشد العفاسي (تلاوة الآية)',
        reciterNameEn: 'Sheikh Mishary Alafasy (Quranic Ayah)',
      };
    }
    return {
      url,
      scope: 'item',
      reciterId: reciter.id,
      reciterNameAr: reciter.nameAr,
      reciterNameEn: reciter.nameEn,
    };
  }

  if (typeof item.chapterId !== 'number') {
    return null;
  }

  const chapterMap = mapsByReciter[reciter.id];
  const entry = chapterMap?.chapters?.[String(item.chapterId)];
  const url = entry?.url?.trim();
  if (!entry || !url) {
    return null;
  }

  return {
    url,
    scope: 'chapter',
    reciterId: reciter.id,
    reciterNameAr: reciter.nameAr,
    reciterNameEn: reciter.nameEn,
    chapterTitle: entry.ihTitle,
  };
}

export function countReciterCoverage(
  items: DhikrItem[],
  reciterId: string | undefined,
  mapsByReciter: AdhkarReciterMapsById,
  scope: 'all' | 'general' | 'quranic' = 'all'
): {matched: number; missing: number; total: number} {
  const reviewed = items.filter((d) => {
    if (!d.reviewed) return false;
    if (scope === 'general') return !isQuranicDuaItem(d);
    if (scope === 'quranic') return isQuranicDuaItem(d);
    return true;
  });
  let matched = 0;
  for (const item of reviewed) {
    if (resolveAdhkarAudio(item, reciterId, mapsByReciter)) {
      matched += 1;
    }
  }
  return {
    matched,
    missing: reviewed.length - matched,
    total: reviewed.length,
  };
}

export interface SequentialAdhkarQueueEntry {
  id: string;
  title: string;
  subtitle: string;
  audioUrl: string;
  source: string;
  reciterNameAr?: string;
  scope?: 'item' | 'chapter';
}

/**
 * Builds a sequential playback queue for the selected Sheikh, skipping unavailable
 * items (zero fallback) and deduplicating consecutive identical chapter URLs so a
 * chapter recording plays once rather than repeating for every item in that chapter.
 */
export function buildResolvedSequentialAdhkarQueue(
  items: DhikrItem[],
  reciterId: string | undefined,
  mapsByReciter: AdhkarReciterMapsById,
  startItemId?: string,
  quranicReciterId?: string
): {entries: SequentialAdhkarQueueEntry[]; startIndex: number} {
  const entries: SequentialAdhkarQueueEntry[] = [];
  let startIndex = 0;
  let lastUrl: string | null = null;

  for (const d of items) {
    if (!d.reviewed) continue;
    const resolved = resolveAdhkarAudio(d, reciterId, mapsByReciter, quranicReciterId);
    if (!resolved) continue;

    if (resolved.scope === 'chapter' && resolved.url === lastUrl) {
      if (startItemId && d.id === startItemId && entries.length > 0) {
        startIndex = entries.length - 1;
      }
      continue;
    }

    if (startItemId && d.id === startItemId) {
      startIndex = entries.length;
    }

    const title =
      resolved.scope === 'chapter' && resolved.chapterTitle
        ? `${resolved.chapterTitle} · ${resolved.reciterNameAr}`
        : `${d.source}`;

    entries.push({
      id: d.id,
      title,
      subtitle:
        resolved.scope === 'chapter'
          ? `تسجيل الباب كاملاً · ${d.arabic.slice(0, 64)}`
          : d.arabic.slice(0, 80),
      audioUrl: resolved.url,
      source: d.source,
      reciterNameAr: resolved.reciterNameAr,
      scope: resolved.scope,
    });
    lastUrl = resolved.url;
  }

  return {entries, startIndex};
}

export function clampAdhkarVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.85;
  return Math.min(1, Math.max(0, Number(value.toFixed(2))));
}
