import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type {QuranSurah} from '../types';
import {
  getFirstPageOfSurah,
  getPageMetaSummary,
  getSegmentsForMushafPage,
  groupQpcVersesByLine,
  JUZ_NAMES,
  type QpcVerse,
} from './qpcMushaf';

test('JUZ_NAMES contains all 30 Juz entries', () => {
  assert.equal(JUZ_NAMES.length, 30);
  assert.equal(JUZ_NAMES[0].nameAr, 'آلم');
  assert.equal(JUZ_NAMES[29].nameAr, 'عمّ');
});

test('groupQpcVersesByLine maps bundled Page 1 & Page 2 into exact Mushaf lines with Surah headers', () => {
  const initPages = JSON.parse(
    fs.readFileSync(path.resolve('public/data/qpc-v2-pages-init.json'), 'utf8')
  ) as Record<string, QpcVerse[]>;

  const p1Lines = groupQpcVersesByLine(initPages['1'], 1);
  assert.ok(p1Lines.length >= 6);
  assert.equal(p1Lines[0].surahHeaderSurahNumber, 1);
  assert.equal(p1Lines[0].showBismillah, false);
  assert.equal(p1Lines[0].isCentered, true);

  const p2Lines = groupQpcVersesByLine(initPages['2'], 2);
  assert.equal(p2Lines[0].surahHeaderSurahNumber, 2);
  assert.equal(p2Lines[0].showBismillah, true);
  assert.equal(p2Lines[0].isCentered, true);
});

test('getSegmentsForMushafPage returns all 3 Surahs on Page 604 and accurate Juz summary', () => {
  const quranRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/quran.json'), 'utf8')
  ) as {surahs: QuranSurah[]};

  const p604 = getSegmentsForMushafPage(quranRaw.surahs, 604);
  assert.equal(p604.length, 3);
  assert.deepEqual(
    p604.map((s) => s.surah.number),
    [112, 113, 114]
  );
  assert.equal(p604[0].startsAtAyahOne, true);

  const meta = getPageMetaSummary(quranRaw.surahs, 604);
  assert.equal(meta.juzNumber, 30);
  assert.equal(meta.primarySurah?.number, 112);

  assert.equal(getFirstPageOfSurah(quranRaw.surahs[111]), 604);
});
