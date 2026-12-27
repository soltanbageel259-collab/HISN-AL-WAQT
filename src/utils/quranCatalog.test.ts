import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type {QuranCatalogData, QuranInfoData} from '../types';
import {
  buildAyahAudioUrlFromTemplate,
  normalizeChapterVerses,
} from './quranCatalog';

test('quran-info.json contains all 15 Sajda ayahs and 6236 ayah metadata entries', () => {
  const info = JSON.parse(
    fs.readFileSync(path.resolve('public/data/quran-info.json'), 'utf8')
  ) as QuranInfoData;

  assert.equal(Object.keys(info.sajdas).length, 15);
  assert.ok(info.sajdas['96:19']);
  assert.ok(info.sajdas['32:15']);
  assert.equal(Object.keys(info.ayahMeta).length, 6236);

  const fatiha1 = info.ayahMeta['1:1'];
  assert.ok(Array.isArray(fatiha1) && fatiha1.length === 3);
  assert.equal(fatiha1[0], 1); // Manzil 1
  assert.equal(fatiha1[1], 1); // Ruku 1
  assert.equal(fatiha1[2], 1); // Maqra 1
});

test('quran-catalog.json is strictly deduplicated across scripts, editions, fonts, and ayah reciters', () => {
  const catalog = JSON.parse(
    fs.readFileSync(path.resolve('public/data/quran-catalog.json'), 'utf8')
  ) as QuranCatalogData;

  // Scripts
  assert.equal(catalog.scripts.length, 13);
  const scriptIds = new Set(catalog.scripts.map((s) => s.id));
  assert.equal(scriptIds.size, catalog.scripts.length);
  assert.ok(scriptIds.has('local-uthmani'));
  assert.ok(scriptIds.has('warsh'));
  assert.ok(scriptIds.has('qalun'));
  assert.ok(scriptIds.has('indopak'));

  // Editions
  assert.ok(catalog.editions.length >= 490);
  const editionIds = new Set<string>();
  const editionSignature = new Set<string>();
  for (const ed of catalog.editions) {
    assert.equal(editionIds.has(ed.id), false, `Duplicate edition id: ${ed.id}`);
    editionIds.add(ed.id);
    const sig = `${ed.code.toLowerCase()}|${ed.author.toLowerCase().trim()}|${ed.kind}`;
    assert.equal(editionSignature.has(sig), false, `Duplicate edition signature: ${sig}`);
    editionSignature.add(sig);
  }

  // Key requested/verified editions present & local Sahih International not duplicated
  assert.ok(editionIds.has('local-en-sahih'));
  assert.ok(editionIds.has('fawaz:ben-muhiuddinkhan'));
  assert.ok(editionIds.has('fawaz:ben-muhiuddinkhan-la'));
  assert.ok(editionIds.has('fawaz:ara-jalaladdinalmah'));
  assert.ok(editionIds.has('risan:pashto_rwwad'));
  const hasSahihDup = catalog.editions.some(
    (e) =>
      e.id !== 'local-en-sahih' &&
      /umm\s*muhammad|saheeh international/i.test(e.author)
  );
  assert.equal(hasSahihDup, false);

  // Fonts
  assert.equal(catalog.fonts.length, 10);
  const fontIds = new Set(catalog.fonts.map((f) => f.id));
  const fontFamilies = new Set(catalog.fonts.map((f) => f.family.toLowerCase()));
  assert.equal(fontIds.size, catalog.fonts.length);
  assert.equal(fontFamilies.size, catalog.fonts.length);
  assert.ok(fontIds.has('amiri-quran'));

  // EveryAyah single-ayah reciters
  assert.equal(catalog.ayahReciters.length, 61);
  const reciterIds = new Set(catalog.ayahReciters.map((r) => r.id));
  const reciterNames = new Set(
    catalog.ayahReciters.map((r) => r.nameEn.toLowerCase().trim())
  );
  assert.equal(reciterIds.size, catalog.ayahReciters.length);
  assert.equal(reciterNames.size, catalog.ayahReciters.length);
});

test('normalizeChapterVerses supports both fawazahmed0 and risanb chapter formats', () => {
  const fawazSample = {
    chapter: [
      {chapter: 5, verse: 1, text: 'O you who have believed, fulfill [all] contracts.'},
      {chapter: 5, verse: 2, text: '  And cooperate in righteousness and piety.  '},
    ],
  };
  assert.deepEqual(normalizeChapterVerses(fawazSample), {
    1: 'O you who have believed, fulfill [all] contracts.',
    2: 'And cooperate in righteousness and piety.',
  });

  const risanSample = {
    id: 1,
    name: 'Al-Fatiha',
    verses: [
      {id: 1, text: 'In the name of Allah'},
      {id: 2, text: 'All praise is due to Allah'},
    ],
  };
  assert.deepEqual(normalizeChapterVerses(risanSample), {
    1: 'In the name of Allah',
    2: 'All praise is due to Allah',
  });

  assert.deepEqual(normalizeChapterVerses(null), {});
  assert.deepEqual(normalizeChapterVerses({}), {});
});

test('buildAyahAudioUrlFromTemplate formats surah and ayah numbers with 3-digit zero padding', () => {
  const url = buildAyahAudioUrlFromTemplate(
    {
      id: 'everyayah/alafasy_128',
      nameEn: 'Mishary Alafasy',
      bitrateKbps: 128,
      reading: 'Hafs',
      urlTemplate: 'https://everyayah.com/data/Alafasy_128kbps/{surah:03d}{ayah:03d}.mp3',
    },
    5,
    12
  );
  assert.equal(url, 'https://everyayah.com/data/Alafasy_128kbps/005012.mp3');

  assert.equal(
    buildAyahAudioUrlFromTemplate('Husary_128kbps', 96, 19),
    'https://everyayah.com/data/Husary_128kbps/096019.mp3'
  );
});
