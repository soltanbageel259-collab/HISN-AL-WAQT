import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePrayerSchedule,
  evaluateDuePrayerAlert,
  formatDurationHMS,
  formatHijriDate,
  inferLocationFromTimezone,
  WORLD_CITIES,
} from './prayerEngine';

test('WORLD_CITIES strictly contains Makkah and Madinah presets only', () => {
  assert.deepEqual(
    WORLD_CITIES.map((c) => c.id),
    ['makkah', 'madinah']
  );
  const autoCairo = inferLocationFromTimezone('Africa/Cairo');
  assert.ok(autoCairo);
  assert.equal(autoCairo.defaultMethod, 'Egyptian');
});

test('formatDurationHMS formats seconds into zero-padded HH:MM:SS', () => {
  assert.equal(formatDurationHMS(0), '00:00:00');
  assert.equal(formatDurationHMS(3661), '01:01:01');
  assert.equal(formatDurationHMS(-12), '00:00:00');
});

test('calculatePrayerSchedule computes 5 valid chronological prayers for Makkah', () => {
  const makkah = WORLD_CITIES.find((c) => c.id === 'makkah')!;
  const now = new Date('2025-04-25T13:32:00Z'); // 16:32 Asia/Riyadh
  const result = calculatePrayerSchedule({
    now,
    location: makkah,
    method: 'UmmAlQura',
    madhab: 'shafi',
    offsets: {fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0},
    clock24h: false,
  });

  assert.equal(result.prayers.length, 5);
  for (let i = 1; i < result.prayers.length; i++) {
    assert.ok(
      result.prayers[i].time.getTime() > result.prayers[i - 1].time.getTime(),
      `${result.prayers[i].key} should be after ${result.prayers[i - 1].key}`
    );
  }
  assert.ok(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(result.nextPrayer));
  assert.ok(result.countdownSeconds >= 0);
});

test('calculatePrayerSchedule applies manual minute offsets accurately', () => {
  const cairo = inferLocationFromTimezone('Africa/Cairo')!;
  const now = new Date('2025-04-25T08:00:00Z');
  const base = calculatePrayerSchedule({
    now,
    location: cairo,
    method: 'Egyptian',
    madhab: 'shafi',
    offsets: {fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0},
    clock24h: true,
  });
  const shifted = calculatePrayerSchedule({
    now,
    location: cairo,
    method: 'Egyptian',
    madhab: 'shafi',
    offsets: {fajr: 5, dhuhr: -3, asr: 0, maghrib: 2, isha: 0},
    clock24h: true,
  });

  assert.equal(shifted.prayers[0].time.getTime() - base.prayers[0].time.getTime(), 5 * 60_000);
  assert.equal(shifted.prayers[1].time.getTime() - base.prayers[1].time.getTime(), -3 * 60_000);
  assert.equal(shifted.prayers[3].time.getTime() - base.prayers[3].time.getTime(), 2 * 60_000);
});

test('calculatePrayerSchedule rolls over to tomorrow Fajr after Isha', () => {
  const makkah = WORLD_CITIES.find((c) => c.id === 'makkah')!;
  const lateNight = new Date('2025-04-25T20:45:00Z'); // 23:45 Makkah time (after Isha)
  const result = calculatePrayerSchedule({
    now: lateNight,
    location: makkah,
    method: 'UmmAlQura',
    madhab: 'shafi',
    offsets: {fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0},
    clock24h: true,
  });

  assert.equal(result.nextPrayer, 'fajr');
  assert.ok(result.nextPrayerTime.getTime() > lateNight.getTime());
});

test('formatHijriDate returns valid Hijri year, month, and day', () => {
  const d = new Date('2025-04-25T12:00:00Z');
  const hijri = formatHijriDate(d, 'Asia/Riyadh', 'ar');
  assert.ok(hijri.yearNumber >= 1446);
  assert.ok(hijri.monthNumber >= 1 && hijri.monthNumber <= 12);
  assert.ok(hijri.dayNumber >= 1 && hijri.dayNumber <= 30);
});

test('evaluateDuePrayerAlert fires per-prayer advance and adhan alerts with custom sounds and deduplication', () => {
  const fajrTime = new Date('2026-12-15T05:30:00+03:00');
  const dhuhrTime = new Date('2026-12-15T12:15:00+03:00');
  const prayers = [
    {key: 'fajr' as const, time: fajrTime, formatted: '5:30 AM'},
    {key: 'dhuhr' as const, time: dhuhrTime, formatted: '12:15 PM'},
    {key: 'asr' as const, time: new Date('2026-12-15T15:20:00+03:00'), formatted: '3:20 PM'},
    {key: 'maghrib' as const, time: new Date('2026-12-15T17:40:00+03:00'), formatted: '5:40 PM'},
    {key: 'isha' as const, time: new Date('2026-12-15T19:10:00+03:00'), formatted: '7:10 PM'},
  ];

  const fired = new Set<string>();
  const baseArgs = {
    prayers,
    timezone: 'Asia/Riyadh',
    remindersEnabled: true,
    prayerAdhanEnabled: {fajr: true, dhuhr: false, asr: true, maghrib: true, isha: true},
    prayerAdvanceMinutes: {fajr: 20 as const, dhuhr: 10 as const, asr: 5 as const, maghrib: 0 as const, isha: 15 as const},
    prayerNotificationSound: {
      fajr: 'makkah_takbeer' as const,
      dhuhr: 'madinah_takbeer' as const,
      asr: 'user:custom-123' as const,
      maghrib: 'default_muezzin' as const,
      isha: 'muezzin:makkah_mulla' as const,
    },
    firedAlertIds: fired,
  };

  // 20 min before Fajr (05:10:15) should fire advance alert with makkah_takbeer
  const advDue = evaluateDuePrayerAlert({
    ...baseArgs,
    now: new Date('2026-12-15T05:10:15+03:00'),
  });
  assert.ok(advDue);
  assert.equal(advDue.prayer, 'fajr');
  assert.equal(advDue.kind, 'advance');
  assert.equal(advDue.minutesBefore, 20);
  assert.equal(advDue.soundId, 'makkah_takbeer');

  // Marking as fired suppresses duplicate trigger within the same minute
  fired.add(advDue.id);
  const advDup = evaluateDuePrayerAlert({
    ...baseArgs,
    now: new Date('2026-12-15T05:10:45+03:00'),
  });
  assert.equal(advDup, null);

  // Disabled prayer (Dhuhr) should never fire advance or adhan alert
  const dhuhrDisabled = evaluateDuePrayerAlert({
    ...baseArgs,
    now: new Date('2026-12-15T12:15:10+03:00'),
  });
  assert.equal(dhuhrDisabled, null);

  // Exact Asr prayer time fires with custom user sound
  const asrDue = evaluateDuePrayerAlert({
    ...baseArgs,
    now: new Date('2026-12-15T15:20:05+03:00'),
  });
  assert.ok(asrDue);
  assert.equal(asrDue.prayer, 'asr');
  assert.equal(asrDue.kind, 'adhan');
  assert.equal(asrDue.soundId, 'user:custom-123');

  // Master remindersEnabled=false suppresses all alerts
  const muted = evaluateDuePrayerAlert({
    ...baseArgs,
    remindersEnabled: false,
    now: new Date('2026-12-15T17:40:05+03:00'),
  });
  assert.equal(muted, null);

  // Iqamah alert fires at prayer time + iqamahMinutes[prayer] using prayerIqamahSound
  const iqamahDue = evaluateDuePrayerAlert({
    ...baseArgs,
    iqamahMinutes: {fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15},
    prayerIqamahSound: {
      fajr: 'iqamah:iqamah_hadrawi',
      dhuhr: 'iqamah:iqamah_hadrawi',
      asr: 'madinah_takbeer',
      maghrib: 'iqamah:iqamah_hadrawi',
      isha: 'silent',
    },
    now: new Date('2026-12-15T15:35:10+03:00'), // 15 min after Asr (15:20)
  });
  assert.ok(iqamahDue);
  assert.equal(iqamahDue.prayer, 'asr');
  assert.equal(iqamahDue.kind, 'iqamah');
  assert.equal(iqamahDue.soundId, 'madinah_takbeer');

  // Silent Iqamah sound does not trigger an alert
  const silentIqamah = evaluateDuePrayerAlert({
    ...baseArgs,
    iqamahMinutes: {fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15},
    prayerIqamahSound: {
      fajr: 'iqamah:iqamah_hadrawi',
      dhuhr: 'iqamah:iqamah_hadrawi',
      asr: 'madinah_takbeer',
      maghrib: 'iqamah:iqamah_hadrawi',
      isha: 'silent',
    },
    now: new Date('2026-12-15T19:25:10+03:00'), // 15 min after Isha (19:10)
  });
  assert.equal(silentIqamah, null);
});
