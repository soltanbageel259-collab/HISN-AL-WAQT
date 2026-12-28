import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  Prayer,
  PrayerTimes,
} from 'adhan';
import type {
  AdvanceAlertMinutes,
  CalculatedPrayers,
  CityLocation,
  DuePrayerAlert,
  LanguageCode,
  MadhabId,
  PrayerEntry,
  PrayerMethodId,
  PrayerName,
  PrayerNotificationSoundId,
  PrayerOffsets,
} from '../types';

export const WORLD_CITIES: CityLocation[] = [
  {
    id: 'makkah',
    nameAr: 'مكة المكرمة',
    nameEn: 'Makkah',
    countryAr: 'المملكة العربية السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 21.4225,
    longitude: 39.8262,
    timezone: 'Asia/Riyadh',
    defaultMethod: 'UmmAlQura',
  },
  {
    id: 'madinah',
    nameAr: 'المدينة المنورة',
    nameEn: 'Madinah',
    countryAr: 'المملكة العربية السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 24.4672,
    longitude: 39.6111,
    timezone: 'Asia/Riyadh',
    defaultMethod: 'UmmAlQura',
  },
];

interface TimezoneReference {
  nameAr: string;
  nameEn: string;
  countryAr: string;
  countryEn: string;
  latitude: number;
  longitude: number;
  defaultMethod: PrayerMethodId;
}

const TIMEZONE_REGION_MAP: Record<string, TimezoneReference> = {
  'Asia/Riyadh': {
    nameAr: 'السعودية (الرياض / المنطقة الوسطى)',
    nameEn: 'Saudi Arabia (Riyadh)',
    countryAr: 'المملكة العربية السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 24.7136,
    longitude: 46.6753,
    defaultMethod: 'UmmAlQura',
  },
  'Asia/Dubai': {
    nameAr: 'الإمارات (دبي)',
    nameEn: 'UAE (Dubai)',
    countryAr: 'الإمارات العربية المتحدة',
    countryEn: 'UAE',
    latitude: 25.2048,
    longitude: 55.2708,
    defaultMethod: 'Dubai',
  },
  'Asia/Qatar': {
    nameAr: 'قطر (الدوحة)',
    nameEn: 'Qatar (Doha)',
    countryAr: 'قطر',
    countryEn: 'Qatar',
    latitude: 25.2854,
    longitude: 51.531,
    defaultMethod: 'Qatar',
  },
  'Asia/Kuwait': {
    nameAr: 'الكويت',
    nameEn: 'Kuwait',
    countryAr: 'الكويت',
    countryEn: 'Kuwait',
    latitude: 29.3759,
    longitude: 47.9774,
    defaultMethod: 'Kuwait',
  },
  'Asia/Bahrain': {
    nameAr: 'البحرين',
    nameEn: 'Bahrain',
    countryAr: 'البحرين',
    countryEn: 'Bahrain',
    latitude: 26.2285,
    longitude: 50.586,
    defaultMethod: 'UmmAlQura',
  },
  'Asia/Muscat': {
    nameAr: 'عُمان (مسقط)',
    nameEn: 'Oman (Muscat)',
    countryAr: 'سلطنة عُمان',
    countryEn: 'Oman',
    latitude: 23.588,
    longitude: 58.3829,
    defaultMethod: 'UmmAlQura',
  },
  'Asia/Aden': {
    nameAr: 'اليمن (عدن / صنعاء)',
    nameEn: 'Yemen (Aden / Sanaa)',
    countryAr: 'اليمن',
    countryEn: 'Yemen',
    latitude: 15.3694,
    longitude: 44.191,
    defaultMethod: 'UmmAlQura',
  },
  'Asia/Amman': {
    nameAr: 'الأردن (عمّان)',
    nameEn: 'Jordan (Amman)',
    countryAr: 'الأردن',
    countryEn: 'Jordan',
    latitude: 31.9454,
    longitude: 35.9284,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Beirut': {
    nameAr: 'لبنان (بيروت)',
    nameEn: 'Lebanon (Beirut)',
    countryAr: 'لبنان',
    countryEn: 'Lebanon',
    latitude: 33.8938,
    longitude: 35.5018,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Damascus': {
    nameAr: 'سوريا (دمشق)',
    nameEn: 'Syria (Damascus)',
    countryAr: 'سوريا',
    countryEn: 'Syria',
    latitude: 33.5138,
    longitude: 36.2765,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Jerusalem': {
    nameAr: 'فلسطين (القدس)',
    nameEn: 'Palestine (Jerusalem)',
    countryAr: 'فلسطين',
    countryEn: 'Palestine',
    latitude: 31.7683,
    longitude: 35.2137,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Gaza': {
    nameAr: 'فلسطين (غزة)',
    nameEn: 'Palestine (Gaza)',
    countryAr: 'فلسطين',
    countryEn: 'Palestine',
    latitude: 31.5,
    longitude: 34.4667,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Baghdad': {
    nameAr: 'العراق (بغداد)',
    nameEn: 'Iraq (Baghdad)',
    countryAr: 'العراق',
    countryEn: 'Iraq',
    latitude: 33.3152,
    longitude: 44.3661,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Africa/Cairo': {
    nameAr: 'مصر (القاهرة)',
    nameEn: 'Egypt (Cairo)',
    countryAr: 'مصر',
    countryEn: 'Egypt',
    latitude: 30.0444,
    longitude: 31.2357,
    defaultMethod: 'Egyptian',
  },
  'Africa/Tripoli': {
    nameAr: 'ليبيا (طرابلس)',
    nameEn: 'Libya (Tripoli)',
    countryAr: 'ليبيا',
    countryEn: 'Libya',
    latitude: 32.8872,
    longitude: 13.1913,
    defaultMethod: 'Egyptian',
  },
  'Africa/Khartoum': {
    nameAr: 'السودان (الخرطوم)',
    nameEn: 'Sudan (Khartoum)',
    countryAr: 'السودان',
    countryEn: 'Sudan',
    latitude: 15.5007,
    longitude: 32.5599,
    defaultMethod: 'Egyptian',
  },
  'Africa/Casablanca': {
    nameAr: 'المغرب (الرباط / الدار البيضاء)',
    nameEn: 'Morocco (Casablanca)',
    countryAr: 'المغرب',
    countryEn: 'Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Africa/Tunis': {
    nameAr: 'تونس',
    nameEn: 'Tunisia (Tunis)',
    countryAr: 'تونس',
    countryEn: 'Tunisia',
    latitude: 36.8065,
    longitude: 10.1815,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Africa/Algiers': {
    nameAr: 'الجزائر',
    nameEn: 'Algeria (Algiers)',
    countryAr: 'الجزائر',
    countryEn: 'Algeria',
    latitude: 36.7538,
    longitude: 3.0588,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Africa/Addis_Ababa': {
    nameAr: 'إثيوبيا (أديس أبابا)',
    nameEn: 'Ethiopia (Addis Ababa)',
    countryAr: 'إثيوبيا',
    countryEn: 'Ethiopia',
    latitude: 9.03,
    longitude: 38.74,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Europe/Istanbul': {
    nameAr: 'تركيا (إسطنبول)',
    nameEn: 'Turkey (Istanbul)',
    countryAr: 'تركيا',
    countryEn: 'Turkey',
    latitude: 41.0082,
    longitude: 28.9784,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Europe/London': {
    nameAr: 'المملكة المتحدة (لندن)',
    nameEn: 'United Kingdom (London)',
    countryAr: 'المملكة المتحدة',
    countryEn: 'United Kingdom',
    latitude: 51.5074,
    longitude: -0.1278,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Europe/Paris': {
    nameAr: 'فرنسا (باريس)',
    nameEn: 'France (Paris)',
    countryAr: 'فرنسا',
    countryEn: 'France',
    latitude: 48.8566,
    longitude: 2.3522,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Europe/Berlin': {
    nameAr: 'ألمانيا (برلين)',
    nameEn: 'Germany (Berlin)',
    countryAr: 'ألمانيا',
    countryEn: 'Germany',
    latitude: 52.52,
    longitude: 13.405,
    defaultMethod: 'MuslimWorldLeague',
  },
  'Asia/Jakarta': {
    nameAr: 'إندونيسيا (جاكرتا)',
    nameEn: 'Indonesia (Jakarta)',
    countryAr: 'إندونيسيا',
    countryEn: 'Indonesia',
    latitude: -6.2088,
    longitude: 106.8456,
    defaultMethod: 'Singapore',
  },
  'Asia/Singapore': {
    nameAr: 'سنغافورة',
    nameEn: 'Singapore',
    countryAr: 'سنغافورة',
    countryEn: 'Singapore',
    latitude: 1.3521,
    longitude: 103.8198,
    defaultMethod: 'Singapore',
  },
  'Asia/Kuala_Lumpur': {
    nameAr: 'ماليزيا (كوالالمبور)',
    nameEn: 'Malaysia (Kuala Lumpur)',
    countryAr: 'ماليزيا',
    countryEn: 'Malaysia',
    latitude: 3.139,
    longitude: 101.6869,
    defaultMethod: 'Singapore',
  },
  'Asia/Karachi': {
    nameAr: 'باكستان (كراتشي)',
    nameEn: 'Pakistan (Karachi)',
    countryAr: 'باكستان',
    countryEn: 'Pakistan',
    latitude: 24.8607,
    longitude: 67.0011,
    defaultMethod: 'Karachi',
  },
  'Asia/Kolkata': {
    nameAr: 'الهند (نيودلهي)',
    nameEn: 'India (New Delhi)',
    countryAr: 'الهند',
    countryEn: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    defaultMethod: 'Karachi',
  },
  'Asia/Dhaka': {
    nameAr: 'بنغلاديش (دكا)',
    nameEn: 'Bangladesh (Dhaka)',
    countryAr: 'بنغلاديش',
    countryEn: 'Bangladesh',
    latitude: 23.8103,
    longitude: 90.4125,
    defaultMethod: 'Karachi',
  },
  'Asia/Kabul': {
    nameAr: 'أفغانستان (كابل)',
    nameEn: 'Afghanistan (Kabul)',
    countryAr: 'أفغانستان',
    countryEn: 'Afghanistan',
    latitude: 34.5553,
    longitude: 69.2075,
    defaultMethod: 'Karachi',
  },
  'Asia/Tehran': {
    nameAr: 'إيران (طهران)',
    nameEn: 'Iran (Tehran)',
    countryAr: 'إيران',
    countryEn: 'Iran',
    latitude: 35.6892,
    longitude: 51.389,
    defaultMethod: 'Tehran',
  },
  'America/Toronto': {
    nameAr: 'كندا (تورونتو)',
    nameEn: 'Canada (Toronto)',
    countryAr: 'كندا',
    countryEn: 'Canada',
    latitude: 43.6532,
    longitude: -79.3832,
    defaultMethod: 'NorthAmerica',
  },
  'America/New_York': {
    nameAr: 'أمريكا (نيويورك)',
    nameEn: 'USA (New York)',
    countryAr: 'الولايات المتحدة',
    countryEn: 'United States',
    latitude: 40.7128,
    longitude: -74.006,
    defaultMethod: 'NorthAmerica',
  },
  'America/Chicago': {
    nameAr: 'أمريكا (شيكاغو)',
    nameEn: 'USA (Chicago)',
    countryAr: 'الولايات المتحدة',
    countryEn: 'United States',
    latitude: 41.8781,
    longitude: -87.6298,
    defaultMethod: 'NorthAmerica',
  },
  'America/Los_Angeles': {
    nameAr: 'أمريكا (لوس أنجلوس)',
    nameEn: 'USA (Los Angeles)',
    countryAr: 'الولايات المتحدة',
    countryEn: 'United States',
    latitude: 34.0522,
    longitude: -118.2437,
    defaultMethod: 'NorthAmerica',
  },
  'Australia/Sydney': {
    nameAr: 'أستراليا (سيدني)',
    nameEn: 'Australia (Sydney)',
    countryAr: 'أستراليا',
    countryEn: 'Australia',
    latitude: -33.8688,
    longitude: 151.2093,
    defaultMethod: 'MuslimWorldLeague',
  },
};

export function inferMethodFromTimezone(timezone: string): PrayerMethodId {
  const ref = TIMEZONE_REGION_MAP[timezone];
  if (ref) return ref.defaultMethod;
  if (timezone.startsWith('America/')) return 'NorthAmerica';
  if (timezone.startsWith('Asia/Riyadh') || timezone.startsWith('Asia/Aden')) return 'UmmAlQura';
  if (timezone.startsWith('Africa/Cairo')) return 'Egyptian';
  return 'MuslimWorldLeague';
}

export function inferLocationFromTimezone(timezone: string): CityLocation {
  const ref = TIMEZONE_REGION_MAP[timezone];
  if (ref) {
    return {
      id: 'auto-tz',
      nameAr: `منطقتي (${ref.nameAr})`,
      nameEn: `My Area (${ref.nameEn})`,
      countryAr: ref.countryAr,
      countryEn: ref.countryEn,
      latitude: ref.latitude,
      longitude: ref.longitude,
      timezone,
      defaultMethod: ref.defaultMethod,
    };
  }

  const shortZone = timezone.split('/').pop()?.replace(/_/g, ' ') || timezone;
  const utcOffsetHours = -new Date().getTimezoneOffset() / 60;
  const approxLng = Number((utcOffsetHours * 15).toFixed(2));
  const approxLat = timezone.startsWith('Australia/') ? -30 : timezone.startsWith('Africa/') ? 10 : 30;

  return {
    id: 'auto-tz',
    nameAr: `منطقتي (${shortZone})`,
    nameEn: `My Area (${shortZone})`,
    countryAr: timezone,
    countryEn: timezone,
    latitude: approxLat,
    longitude: approxLng,
    timezone,
    defaultMethod: inferMethodFromTimezone(timezone),
  };
}

export function buildAutoDetectedLocation(
  latitude: number,
  longitude: number,
  timezone: string
): CityLocation {
  const ref = TIMEZONE_REGION_MAP[timezone];
  const shortZone = timezone.split('/').pop()?.replace(/_/g, ' ') || timezone;
  return {
    id: 'gps-current',
    nameAr: ref ? `منطقتي (${ref.nameAr})` : `منطقتي الحالية (${shortZone})`,
    nameEn: ref ? `My Area (${ref.nameEn})` : `My Current Area (${shortZone})`,
    countryAr: ref ? ref.countryAr : timezone,
    countryEn: ref ? ref.countryEn : timezone,
    latitude: Number(latitude.toFixed(4)),
    longitude: Number(longitude.toFixed(4)),
    timezone,
    defaultMethod: inferMethodFromTimezone(timezone),
  };
}

export const CALCULATION_METHODS: {
  id: PrayerMethodId;
  nameAr: string;
  nameEn: string;
}[] = [
  {id: 'UmmAlQura', nameAr: 'أم القرى (مكة المكرمة)', nameEn: 'Umm Al-Qura University, Makkah'},
  {id: 'MuslimWorldLeague', nameAr: 'رابطة العالم الإسلامي', nameEn: 'Muslim World League'},
  {id: 'Egyptian', nameAr: 'الهيئة المصرية العامة للمساحة', nameEn: 'Egyptian General Authority'},
  {id: 'NorthAmerica', nameAr: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', nameEn: 'ISNA (North America)'},
  {id: 'Karachi', nameAr: 'جامعة العلوم الإسلامية بكراتشي', nameEn: 'University of Islamic Sciences, Karachi'},
  {id: 'Dubai', nameAr: 'دائرة الشؤون الإسلامية بدبي', nameEn: 'Dubai'},
  {id: 'Kuwait', nameAr: 'وزارة الأوقاف الكويتية', nameEn: 'Kuwait'},
  {id: 'Qatar', nameAr: 'تقويم قطر', nameEn: 'Qatar'},
  {id: 'Singapore', nameAr: 'سنغافورة / إندونيسيا', nameEn: 'Singapore / Southeast Asia'},
  {id: 'Tehran', nameAr: 'طهران', nameEn: 'Tehran'},
];

export function resolveAdhanParams(method: PrayerMethodId, madhab: MadhabId, latitude: number): CalculationParameters {
  let params: CalculationParameters;
  switch (method) {
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'Kuwait':
      params = CalculationMethod.Kuwait();
      break;
    case 'Qatar':
      params = CalculationMethod.Qatar();
      break;
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'Tehran':
      params = CalculationMethod.Tehran();
      break;
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (Math.abs(latitude) >= 48) {
    params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  }
  return params;
}

export function formatTimeInZone(date: Date, timezone: string, use24h: boolean, locale = 'en-US'): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: !use24h,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: !use24h,
    });
  }
}

export function formatClockWithSeconds(date: Date, timezone: string, use24h: boolean): {time: string; period: string} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: !use24h,
    }).formatToParts(date);
    const hour = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const second = parts.find((p) => p.type === 'second')?.value ?? '00';
    const dayPeriod = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
    return {
      time: `${hour}:${minute}:${second}`,
      period: dayPeriod,
    };
  } catch {
    return {time: date.toTimeString().slice(0, 8), period: ''};
  }
}

export function formatDurationHMS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function calculatePrayerSchedule(options: {
  now: Date;
  location: CityLocation;
  method: PrayerMethodId;
  madhab: MadhabId;
  offsets: PrayerOffsets;
  clock24h: boolean;
  iqamahMinutes?: Record<PrayerName, number>;
}): CalculatedPrayers {
  const {now, location, method, madhab, offsets, clock24h, iqamahMinutes} = options;
  const coords = new Coordinates(location.latitude, location.longitude);
  const params = resolveAdhanParams(method, madhab, location.latitude);

  // Get the local calendar date in the selected location's timezone so date transitions are accurate
  const localParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: location.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = Number(localParts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
  const month = Number(localParts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1) - 1;
  const day = Number(localParts.find((p) => p.type === 'day')?.value ?? now.getDate());
  const targetDate = new Date(year, month, day);

  const pt = new PrayerTimes(coords, targetDate, params);

  const rawEntries: PrayerEntry[] = [
    {key: 'fajr', time: addMinutes(pt.fajr, offsets.fajr), formatted: ''},
    {key: 'dhuhr', time: addMinutes(pt.dhuhr, offsets.dhuhr), formatted: ''},
    {key: 'asr', time: addMinutes(pt.asr, offsets.asr), formatted: ''},
    {key: 'maghrib', time: addMinutes(pt.maghrib, offsets.maghrib), formatted: ''},
    {key: 'isha', time: addMinutes(pt.isha, offsets.isha), formatted: ''},
  ];
  const entries: PrayerEntry[] = rawEntries.map((entry) => ({
    ...entry,
    formatted: formatTimeInZone(entry.time, location.timezone, clock24h),
  }));

  const nowMs = now.getTime();
  let nextEntry = entries.find((e) => e.time.getTime() > nowMs);
  if (!nextEntry) {
    const tomorrow = new Date(year, month, day + 1);
    const tomorrowPt = new PrayerTimes(coords, tomorrow, params);
    const tomorrowFajr = addMinutes(tomorrowPt.fajr, offsets.fajr);
    nextEntry = {
      key: 'fajr',
      time: tomorrowFajr,
      formatted: formatTimeInZone(tomorrowFajr, location.timezone, clock24h),
    };
  }

  const countdownSeconds = Math.max(0, Math.floor((nextEntry.time.getTime() - nowMs) / 1000));

  // Active Iqamah window check (between prayer Adhan and Adhan + iqamahMinutes)
  let activeIqamahPrayer: PrayerName | null = null;
  let iqamahRemainingSeconds = 0;
  if (iqamahMinutes) {
    for (const entry of entries) {
      const iqamahDur = (iqamahMinutes[entry.key] ?? 15) * 60;
      const elapsedSec = Math.floor((nowMs - entry.time.getTime()) / 1000);
      if (elapsedSec >= 0 && elapsedSec < iqamahDur) {
        activeIqamahPrayer = entry.key;
        iqamahRemainingSeconds = iqamahDur - elapsedSec;
        break;
      }
    }
  }

  // Keep reference to Prayer enum from adhan for internal completeness
  void Prayer.None;

  return {
    prayers: entries,
    sunrise: pt.sunrise,
    sunriseFormatted: formatTimeInZone(pt.sunrise, location.timezone, clock24h),
    nextPrayer: nextEntry.key,
    nextPrayerTime: nextEntry.time,
    countdownSeconds,
    countdownText: formatDurationHMS(countdownSeconds),
    activeIqamahPrayer,
    iqamahRemainingSeconds,
    iqamahRemainingText: formatDurationHMS(iqamahRemainingSeconds),
  };
}

export function formatHijriDate(date: Date, timezone: string, lang: LanguageCode): {
  full: string;
  monthNumber: number;
  dayNumber: number;
  yearNumber: number;
  monthName: string;
} {
  const locale =
    lang === 'ar' || lang === 'ur' || lang === 'ps' || lang === 'prs'
      ? 'ar-SA-u-ca-islamic-umalqura'
      : lang === 'tr'
      ? 'tr-TR-u-ca-islamic-umalqura'
      : 'en-US-u-ca-islamic-umalqura';
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      timeZone: timezone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const dayNumber = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const monthNumber = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
    const yearNumber = Number(parts.find((p) => p.type === 'year')?.value ?? 1448);

    const monthName = new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      month: 'long',
    }).format(date);

    const full = new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);

    return {full, monthNumber, dayNumber, yearNumber, monthName};
  } catch {
    return {
      full: '1448 AH',
      monthNumber: 1,
      dayNumber: 1,
      yearNumber: 1448,
      monthName: 'Muharram',
    };
  }
}

export const ADVANCE_ALERT_OPTIONS: AdvanceAlertMinutes[] = [0, 5, 10, 15, 20, 30];
export const IQAMAH_DELAY_OPTIONS: number[] = [0, 5, 10, 15, 20, 25, 30];

export function formatLocalDateKey(date: Date, timezone: string): string {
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

export function evaluateDuePrayerAlert(options: {
  now: Date;
  prayers: PrayerEntry[];
  timezone: string;
  remindersEnabled: boolean;
  prayerAdhanEnabled: Record<PrayerName, boolean>;
  prayerAdvanceMinutes: Record<PrayerName, AdvanceAlertMinutes>;
  prayerNotificationSound: Record<PrayerName, PrayerNotificationSoundId>;
  iqamahMinutes?: Record<PrayerName, number>;
  prayerIqamahSound?: Record<PrayerName, PrayerNotificationSoundId>;
  firedAlertIds: Set<string>;
}): DuePrayerAlert | null {
  const {
    now,
    prayers,
    timezone,
    remindersEnabled,
    prayerAdhanEnabled,
    prayerAdvanceMinutes,
    prayerNotificationSound,
    iqamahMinutes,
    prayerIqamahSound,
    firedAlertIds,
  } = options;

  if (!remindersEnabled) return null;

  const nowMs = now.getTime();
  const dateKey = formatLocalDateKey(now, timezone);
  const triggerWindowMs = 59_000;

  for (const entry of prayers) {
    if (!prayerAdhanEnabled[entry.key]) continue;

    const soundId: PrayerNotificationSoundId =
      prayerNotificationSound[entry.key] ?? 'default_muezzin';

    const exactDelta = nowMs - entry.time.getTime();
    if (exactDelta >= 0 && exactDelta < triggerWindowMs) {
      const id = `${dateKey}:${entry.key}:adhan`;
      if (!firedAlertIds.has(id)) {
        return {
          id,
          prayer: entry.key,
          kind: 'adhan',
          minutesBefore: 0,
          soundId,
          scheduledTime: entry.time,
        };
      }
    }

    const iqamahDelay = iqamahMinutes?.[entry.key] ?? 0;
    if (iqamahDelay > 0) {
      const iqamahTime = new Date(entry.time.getTime() + iqamahDelay * 60_000);
      const iqamahDelta = nowMs - iqamahTime.getTime();
      if (iqamahDelta >= 0 && iqamahDelta < triggerWindowMs) {
        const iqamahSound: PrayerNotificationSoundId =
          prayerIqamahSound?.[entry.key] ?? 'iqamah:iqamah_hadrawi';
        if (iqamahSound !== 'silent') {
          const id = `${dateKey}:${entry.key}:iqamah:${iqamahDelay}`;
          if (!firedAlertIds.has(id)) {
            return {
              id,
              prayer: entry.key,
              kind: 'iqamah',
              minutesBefore: 0,
              soundId: iqamahSound,
              scheduledTime: iqamahTime,
            };
          }
        }
      }
    }

    const advMinutes = prayerAdvanceMinutes[entry.key] ?? 0;
    if (advMinutes > 0) {
      const advTime = new Date(entry.time.getTime() - advMinutes * 60_000);
      const advDelta = nowMs - advTime.getTime();
      if (advDelta >= 0 && advDelta < triggerWindowMs) {
        const id = `${dateKey}:${entry.key}:advance:${advMinutes}`;
        if (!firedAlertIds.has(id)) {
          return {
            id,
            prayer: entry.key,
            kind: 'advance',
            minutesBefore: advMinutes,
            soundId,
            scheduledTime: advTime,
          };
        }
      }
    }
  }

  return null;
}

export function formatGregorianDate(date: Date, timezone: string, lang: LanguageCode): string {
  const localeMap: Record<LanguageCode, string> = {
    ar: 'ar-EG',
    en: 'en-US',
    tr: 'tr-TR',
    id: 'id-ID',
    hi: 'hi-IN',
    ur: 'ur-PK',
    am: 'am-ET',
    ps: 'ps-AF',
    prs: 'fa-AF',
    bn: 'bn-BD',
  };
  try {
    return new Intl.DateTimeFormat(localeMap[lang] || 'en-US', {
      timeZone: timezone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}
