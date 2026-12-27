import type {DhikrCategory, DhikrItem} from '../types';

export type TimePeriod = 'morning' | 'daytime' | 'evening' | 'night';

export interface CuratedDailyAyah {
  surah: number;
  ayah: number;
  surahNameAr: string;
  surahNameEn: string;
  arabic: string;
  translationEn: string;
}

export const CURATED_DAILY_AYAT: CuratedDailyAyah[] = [
  {
    surah: 2,
    ayah: 153,
    surahNameAr: 'سورة البقرة',
    surahNameEn: 'Al-Baqarah',
    arabic: 'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ',
    translationEn: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
  },
  {
    surah: 94,
    ayah: 6,
    surahNameAr: 'سورة الشرح',
    surahNameEn: 'Ash-Sharh',
    arabic: 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
    translationEn: 'Indeed, with hardship [will be] ease.',
  },
  {
    surah: 13,
    ayah: 28,
    surahNameAr: 'سورة الرعد',
    surahNameEn: 'Ar-Ra\'d',
    arabic: 'ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ',
    translationEn: 'Those who have believed and whose hearts are assured by the remembrance of Allah. Unquestionably, by the remembrance of Allah hearts are assured.',
  },
  {
    surah: 49,
    ayah: 13,
    surahNameAr: 'سورة الحجرات',
    surahNameEn: 'Al-Hujurat',
    arabic: 'يَٰٓأَيُّهَا ٱلنَّاسُ إِنَّا خَلَقْنَٰكُم مِّن ذَكَرٍ وَأُنثَىٰ وَجَعَلْنَٰكُمْ شُعُوبًا وَقَبَآئِلَ لِتَعَارَفُوٓا۟ ۚ إِنَّ أَكْرَمَكُمْ عِندَ ٱللَّهِ أَتْقَىٰكُمْ ۚ إِنَّ ٱللَّهَ عَلِيمٌ خَبِيرٌ',
    translationEn: 'O mankind, indeed We have created you from male and female and made you peoples and tribes that you may know one another. Indeed, the most noble of you in the sight of Allah is the most righteous of you.',
  },
  {
    surah: 2,
    ayah: 286,
    surahNameAr: 'سورة البقرة',
    surahNameEn: 'Al-Baqarah',
    arabic: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ',
    translationEn: 'Allah does not charge a soul except [with that within] its capacity.',
  },
  {
    surah: 39,
    ayah: 53,
    surahNameAr: 'سورة الزمر',
    surahNameEn: 'Az-Zumar',
    arabic: 'قُلْ يَٰعِبَادِىَ ٱلَّذِينَ أَسْرَفُوا۟ عَلَىٰٓ أَنفُسِهِمْ لَا تَقْنَطُوا۟ مِن رَّحْمَةِ ٱللَّهِ ۚ إِنَّ ٱللَّهَ يَغْفِرُ ٱلذُّنُوبَ جَمِيعًا',
    translationEn: 'Say, "O My servants who have transgressed against themselves, do not despair of the mercy of Allah. Indeed, Allah forgives all sins."',
  },
  {
    surah: 65,
    ayah: 3,
    surahNameAr: 'سورة الطلاق',
    surahNameEn: 'At-Talaq',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥٓ ۚ إِنَّ ٱللَّهَ بَٰلِغُ أَمْرِهِۦ',
    translationEn: 'And whoever relies upon Allah - then He is sufficient for him. Indeed, Allah will accomplish His purpose.',
  },
];

export function getLocalHourInTimezone(date: Date, timezone: string): number {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).format(date);
    const parsed = Number(hourStr);
    return Number.isFinite(parsed) ? parsed % 24 : date.getHours();
  } catch {
    return date.getHours();
  }
}

export function getTimePeriodForHour(hour: number): TimePeriod {
  if (hour >= 4 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 15) return 'daytime';
  if (hour >= 15 && hour < 20) return 'evening';
  return 'night';
}

export function getAllowedCategoriesForPeriod(period: TimePeriod, isPostPrayerWindow = false): DhikrCategory[] {
  if (isPostPrayerWindow) {
    return ['post_prayer', 'quranic_dua'];
  }
  switch (period) {
    case 'morning':
      return ['morning', 'waking', 'quranic_dua'];
    case 'daytime':
      return ['general_dua', 'quranic_dua'];
    case 'evening':
      return ['evening', 'quranic_dua'];
    case 'night':
      return ['sleep', 'quranic_dua'];
  }
}

function isInvocationForTvShowcase(item: DhikrItem): boolean {
  const t = item.arabic.trim();
  if (!t || t.length < 12 || t.length > 520) return false;
  // Exclude stage-direction / narrator framing fragments from the headline TV card
  if (/^(يَقُولُ|يَنْفُثُ|يَبْدَأُ|يَجْمَعُ|رَكِبَ|قَالَ النَّبِيُّ|وَقَالَ|كَانَ الرَّجُلُ|جَاءَ أَعْرَابِيٌّ|عَنْ عَبْدِ)/.test(t)) {
    return false;
  }
  return true;
}

export function getTvShowcasePool(
  allAdhkar: DhikrItem[],
  now: Date,
  timezone: string,
  isPostPrayerWindow = false
): DhikrItem[] {
  const hour = getLocalHourInTimezone(now, timezone);
  const period = getTimePeriodForHour(hour);
  const allowedCats = getAllowedCategoriesForPeriod(period, isPostPrayerWindow);

  const reviewed = allAdhkar.filter((d) => d.reviewed);
  const showcaseReviewed = reviewed.filter(isInvocationForTvShowcase);
  const candidateBase = showcaseReviewed.length > 0 ? showcaseReviewed : reviewed;
  const pool = candidateBase.filter((d) => allowedCats.includes(d.category));
  return pool.length > 0 ? pool : candidateBase.length > 0 ? candidateBase : allAdhkar;
}

export function selectRotatingDhikr(
  allAdhkar: DhikrItem[],
  now: Date,
  timezone: string,
  options?: {rotationSeconds?: number; isPostPrayerWindow?: boolean}
): {item: DhikrItem; period: TimePeriod; slotIndex: number; secondsUntilNext: number} {
  const rotationSeconds = options?.rotationSeconds ?? 20;
  const hour = getLocalHourInTimezone(now, timezone);
  const period = getTimePeriodForHour(hour);
  const activePool = getTvShowcasePool(
    allAdhkar,
    now,
    timezone,
    Boolean(options?.isPostPrayerWindow)
  );

  const totalSec = Math.floor(now.getTime() / 1000);
  const slotIndex = Math.floor(totalSec / rotationSeconds);
  const secondsUntilNext = rotationSeconds - (totalSec % rotationSeconds);
  const item = activePool[slotIndex % activePool.length];

  return {item, period, slotIndex, secondsUntilNext};
}

export function getLocalDayKey(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function selectAyahOfTheDay(date: Date, timezone: string): CuratedDailyAyah {
  const dayKey = getLocalDayKey(date, timezone);
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return CURATED_DAILY_AYAT[hash % CURATED_DAILY_AYAT.length];
}
