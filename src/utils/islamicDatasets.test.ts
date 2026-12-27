import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {AUTHENTIC_ADHKAR} from '../data/adhkarData';
import type {DhikrItem, HisnRawEntry, NameOfAllah, QuranSurah, SurahBitaqah} from '../types';
import {
  buildSequentialDhikrQueue,
  cleanAdhkarArabicText,
  extractHisnChapters,
  findJuzTarget,
  findMushafPageTarget,
  mapHisnJsonToDhikrItems,
  mergeFullAdhkarCatalog,
} from './islamicDatasets';
import {getTvShowcasePool} from './tvDhikr';

test('bundled public/data datasets load with full expected counts and clean text', () => {
  const hisnRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as HisnRawEntry[];
  const bitaqat = JSON.parse(
    fs.readFileSync(path.resolve('public/data/albitaqat.json'), 'utf8')
  ) as SurahBitaqah[];
  const names = JSON.parse(
    fs.readFileSync(path.resolve('public/data/names-of-allah.json'), 'utf8')
  ) as NameOfAllah[];

  assert.equal(hisnRaw.length, 267);
  assert.equal(bitaqat.length, 114);
  assert.equal(names.length, 99);

  // Ensure zero PUA (\uE000-\uF8FF) or U+FFFD replacement chars across all datasets
  for (const file of ['hisn-adhkar.json', 'albitaqat.json', 'names-of-allah.json']) {
    const rawText = fs.readFileSync(path.resolve('public/data', file), 'utf8');
    assert.equal(
      /[\uE000-\uF8FF\uFFFD]/.test(rawText),
      false,
      `${file} should not contain PUA or replacement characters`
    );
  }
  assert.ok(bitaqat[0].wordsCount > 0);
  assert.ok(hisnRaw[0].audioUrl?.startsWith('https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/'));
});

test('cleanAdhkarArabicText, hisn-adhkar.json, and AUTHENTIC_ADHKAR have zero stray brackets, tatweels, or known typos', () => {
  const cleaned = cleanAdhkarArabicText(
    '(( اللهم بِفَضْلِكِ على نَبَيِّنَا سُبُّوُحٌ )) (الثوب) [ثلاثاً]...'
  );
  assert.equal(cleaned.includes('('), false);
  assert.equal(cleaned.includes(')'), false);
  assert.equal(cleaned.includes('['), false);
  assert.equal(cleaned.includes(']'), false);
  assert.equal(cleaned.includes('..'), false);
  assert.equal(cleaned.includes('بِفَضْلِكَ'), true);
  assert.equal(cleaned.includes('نَبِيِّنَا'), true);
  assert.equal(cleaned.includes('سُبُّوحٌ'), true);

  const hisnRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as HisnRawEntry[];

  for (const entry of hisnRaw) {
    assert.equal(/[()[\]]|\.\.|\u0640/.test(entry.arabic), false, `Stray bracket/tatweel in ${entry.id}: ${entry.arabic}`);
    assert.equal(/بِفَضْلِكِ|نَبَيِّنَا|سُبُّوُحٌ/.test(entry.arabic), false, `Known typo in ${entry.id}: ${entry.arabic}`);
  }

  for (const item of AUTHENTIC_ADHKAR) {
    assert.equal(/[()]/.test(item.arabic), false, `ASCII parenthesis in AUTHENTIC_ADHKAR ${item.id}: ${item.arabic}`);
  }
});

test('mapHisnJsonToDhikrItems and extractHisnChapters preserve 132 chapters and audio URLs', () => {
  const hisnRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as HisnRawEntry[];
  const mapped = mapHisnJsonToDhikrItems(hisnRaw);
  const chapters = extractHisnChapters(mapped);

  assert.equal(mapped.length, 267);
  assert.equal(chapters.length, 132);
  assert.equal(chapters[0].chapterId, 1);
  assert.equal(mapped[0].reviewed, true);
});

test('buildSequentialDhikrQueue and getTvShowcasePool return clean playable adhkar', () => {
  const hisnRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as HisnRawEntry[];
  const merged = mergeFullAdhkarCatalog(AUTHENTIC_ADHKAR, mapHisnJsonToDhikrItems(hisnRaw));
  const queue = buildSequentialDhikrQueue(merged);
  assert.ok(queue.length >= 250);
  assert.ok(queue.every((d) => Boolean(d.audioUrl)));

  const showcase = getTvShowcasePool(merged, new Date('2025-04-25T14:30:00Z'), 'Asia/Riyadh', false);
  assert.ok(showcase.length > 0);
  assert.equal(
    showcase.some((d) => /^(يَقُولُ|يَنْفُثُ|يَبْدَأُ|يَجْمَعُ)/.test(d.arabic.trim())),
    false
  );
});

test('mergeFullAdhkarCatalog preserves user-added items while adding all Hisn entries', () => {
  const base: DhikrItem[] = [
    {
      id: 'user-dhikr-1',
      category: 'general_dua',
      arabic: 'اللهم اغفر لي',
      translationEn: 'O Allah forgive me',
      source: 'User',
      authenticity: 'User Added',
      reviewed: true,
    },
  ];
  const hisn: DhikrItem[] = [
    {
      id: 'hisn-1-1',
      category: 'morning',
      arabic: 'أصبحنا وأصبح الملك لله',
      translationEn: 'Morning remembrance',
      source: 'حصن المسلم',
      authenticity: 'حصن المسلم',
      reviewed: true,
      chapterId: 1,
      chapterTitleAr: 'أذكار الصباح والمساء',
      audioUrl: 'https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/75.mp3',
    },
  ];

  const merged = mergeFullAdhkarCatalog(base, hisn);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'user-dhikr-1');
  assert.equal(merged[1].audioUrl, 'https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/75.mp3');
});

test('findMushafPageTarget and findJuzTarget resolve exact page and juz starts', () => {
  const quranRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/quran.json'), 'utf8')
  ) as {surahs: QuranSurah[]};

  const page1 = findMushafPageTarget(quranRaw.surahs, 1);
  assert.deepEqual(page1, {surah: 1, ayah: 1});

  const page604 = findMushafPageTarget(quranRaw.surahs, 604);
  assert.deepEqual(page604, {surah: 112, ayah: 1});

  const juz30 = findJuzTarget(quranRaw.surahs, 30);
  assert.deepEqual(juz30, {surah: 78, ayah: 1});

  assert.equal(findMushafPageTarget(quranRaw.surahs, 605), null);
  assert.equal(findJuzTarget(quranRaw.surahs, 31), null);
});
