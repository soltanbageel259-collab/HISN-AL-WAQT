import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAyahTimeRanges,
  findActiveAyahAtTime,
  groupAyahsByMushafPage,
  stripLeadingBasmalah,
} from './mushafTracking.ts';

test('stripLeadingBasmalah strips Basmalah prefix from non-Fatiha Surah Ayah 1 without stripping Fatiha', () => {
  const fatiha1 = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  assert.equal(stripLeadingBasmalah(1, 1, fatiha1), fatiha1);

  const baqara1 = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ';
  assert.equal(stripLeadingBasmalah(2, 1, baqara1), 'الٓمٓ');
});

test('computeAyahTimeRanges and findActiveAyahAtTime track Ayahs proportionally across duration', () => {
  const ayahs = [
    {n: 1, g: 1, t: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', j: 1, p: 1},
    {n: 2, g: 2, t: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', j: 1, p: 1},
    {n: 3, g: 3, t: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', j: 1, p: 1},
  ];
  const ranges = computeAyahTimeRanges(1, ayahs, 30);
  assert.equal(ranges.length, 3);
  assert.equal(ranges[0].startSec, 0);
  assert.equal(ranges[2].endSec, 30);

  assert.equal(findActiveAyahAtTime(ranges, 1), 1);
  assert.equal(findActiveAyahAtTime(ranges, 15), 2);
  assert.equal(findActiveAyahAtTime(ranges, 29), 3);
});

test('groupAyahsByMushafPage splits Ayahs by Madinah Mushaf page number', () => {
  const ayahs = [
    {n: 1, g: 8, t: 'Ayah 1', j: 1, p: 2},
    {n: 2, g: 9, t: 'Ayah 2', j: 1, p: 2},
    {n: 6, g: 13, t: 'Ayah 6', j: 1, p: 3},
  ];
  const pages = groupAyahsByMushafPage(ayahs);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].pageNumber, 2);
  assert.equal(pages[0].ayahs.length, 2);
  assert.equal(pages[1].pageNumber, 3);
  assert.equal(pages[1].ayahs.length, 1);
});
