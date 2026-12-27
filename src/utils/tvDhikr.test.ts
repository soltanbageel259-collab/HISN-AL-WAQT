import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTHENTIC_ADHKAR} from '../data/adhkarData';
import {
  getTimePeriodForHour,
  selectAyahOfTheDay,
  selectRotatingDhikr,
} from './tvDhikr';

test('getTimePeriodForHour classifies morning, daytime, evening, and night accurately', () => {
  assert.equal(getTimePeriodForHour(6), 'morning');
  assert.equal(getTimePeriodForHour(13), 'daytime');
  assert.equal(getTimePeriodForHour(17), 'evening');
  assert.equal(getTimePeriodForHour(22), 'night');
  assert.equal(getTimePeriodForHour(2), 'night');
});

test('selectRotatingDhikr switches every 20 seconds and matches local time period', () => {
  const morningBase = new Date('2025-04-25T04:30:00Z'); // 07:30 Asia/Riyadh
  const t1 = selectRotatingDhikr(AUTHENTIC_ADHKAR, morningBase, 'Asia/Riyadh');
  const t2 = selectRotatingDhikr(
    AUTHENTIC_ADHKAR,
    new Date(morningBase.getTime() + 20_000),
    'Asia/Riyadh'
  );

  assert.equal(t1.period, 'morning');
  assert.ok(['morning', 'waking', 'quranic_dua'].includes(t1.item.category));
  assert.notEqual(t1.slotIndex, t2.slotIndex);

  const eveningBase = new Date('2025-04-25T14:30:00Z'); // 17:30 Asia/Riyadh
  const tEve = selectRotatingDhikr(AUTHENTIC_ADHKAR, eveningBase, 'Asia/Riyadh');
  assert.equal(tEve.period, 'evening');
  assert.ok(['evening', 'quranic_dua'].includes(tEve.item.category));
});

test('selectAyahOfTheDay stays consistent for the entire local calendar day', () => {
  const morning = new Date('2025-04-25T05:00:00Z');
  const evening = new Date('2025-04-25T18:30:00Z');
  const a1 = selectAyahOfTheDay(morning, 'Asia/Riyadh');
  const a2 = selectAyahOfTheDay(evening, 'Asia/Riyadh');
  assert.equal(a1.surah, a2.surah);
  assert.equal(a1.ayah, a2.ayah);
  assert.ok(a1.arabic.length > 0);
});
