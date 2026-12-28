import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ADHKAR_RECITERS,
  buildResolvedSequentialAdhkarQueue,
  clampAdhkarVolume,
  countReciterCoverage,
  DEFAULT_ADHKAR_RECITER_ID,
  getAdhkarReciter,
  isQuranicDuaItem,
  resolveAdhkarAudio,
  type AdhkarChapterAudioMap,
} from '../data/adhkarReciters';
import {AUTHENTIC_ADHKAR} from '../data/adhkarData';
import type {DhikrItem, HisnRawEntry} from '../types';
import {mapHisnJsonToDhikrItems, mergeFullAdhkarCatalog} from './islamicDatasets';
import {getLabels, SUPPORTED_LANGUAGES} from './i18n';

const hisnPath = path.resolve(process.cwd(), 'public/data/hisn-adhkar.json');
const extraPath = path.resolve(process.cwd(), 'public/data/adhkar-org-extra.json');
const oldMapPath = path.resolve(process.cwd(), 'public/data/hamad-alduraihim-map.json');

const hisnRaw = JSON.parse(fs.readFileSync(hisnPath, 'utf8')) as HisnRawEntry[];
const extraRaw = JSON.parse(fs.readFileSync(extraPath, 'utf8')) as DhikrItem[];
const hisnItems = mapHisnJsonToDhikrItems(hisnRaw);
const fullCatalog = mergeFullAdhkarCatalog(
  mergeFullAdhkarCatalog(AUTHENTIC_ADHKAR, hisnItems),
  extraRaw
);

test('ADHKAR_RECITERS includes 3 daily Adhkar Sheikhs plus 8 clean voice-only Quranic reciters', () => {
  assert.equal(fs.existsSync(oldMapPath), false, 'Old superseded 64kbps chapter map should be deleted');
  assert.equal(ADHKAR_RECITERS.length, 11);

  const hamad = getAdhkarReciter(DEFAULT_ADHKAR_RECITER_ID);
  assert.equal(hamad.id, 'hamad_alduraihim');
  assert.equal(hamad.mode, 'item');
  assert.equal(hamad.sourcePageUrl, 'https://github.com/rn0x/Adhkar-json');
  assert.equal(getAdhkarReciter('default_rn0x').id, 'hamad_alduraihim');

  const quranicReciters = ADHKAR_RECITERS.filter((r) => r.mode === 'quranic_reciter');
  assert.equal(quranicReciters.length, 8);
  for (const r of quranicReciters) {
    assert.ok(r.previewUrl.startsWith('https://everyayah.com/data/'));
    assert.ok(r.quranUrlTemplate?.includes('{surah:03d}{ayah:03d}.mp3'));
  }
});

test('full catalog now has 355 playable items (336 Hamad rn0x + 19 Alafasy Quranic duas) and 9 text-only', () => {
  const cov = countReciterCoverage(fullCatalog, 'hamad_alduraihim', {});
  assert.equal(cov.matched, 355);
  assert.equal(cov.missing, 9);

  let hamadCount = 0;
  let alafasyCount = 0;
  for (const item of fullCatalog.filter((d) => d.reviewed)) {
    const resolved = resolveAdhkarAudio(item, 'hamad_alduraihim', {});
    if (!resolved) continue;
    if (resolved.reciterId === 'hamad_alduraihim') hamadCount += 1;
    else if (resolved.reciterId === 'alafasy_quran') alafasyCount += 1;
  }
  assert.equal(hamadCount, 336);
  assert.equal(alafasyCount, 19);
});

test('Quranic reciters resolve ONLY the 24 Quranic dua verses and return null for non-Quranic items', () => {
  const quranicReciters = ADHKAR_RECITERS.filter((r) => r.mode === 'quranic_reciter');
  const nonQuranic = hisnItems.find((d) => !d.surahRef);
  assert.ok(nonQuranic);

  for (const reciter of quranicReciters) {
    const cov = countReciterCoverage(fullCatalog, reciter.id, {});
    assert.equal(cov.matched, 24, `Expected 24 Quranic duas for ${reciter.id}`);
    assert.equal(resolveAdhkarAudio(nonQuranic, reciter.id, {}), null);
  }
});

test('buildResolvedSequentialAdhkarQueue preserves individual clips and skips missing items', () => {
  const ch1Items = hisnItems.filter((d) => d.chapterId === 1).slice(0, 3);
  const missingItem = extraRaw.find((d) => !d.audioUrl);
  assert.ok(missingItem);

  const {entries, startIndex} = buildResolvedSequentialAdhkarQueue(
    [...ch1Items, missingItem],
    'hamad_alduraihim',
    {},
    ch1Items[2].id
  );
  assert.equal(entries.length, 3);
  assert.equal(startIndex, 2);
  assert.equal(entries[0].scope, 'item');
});

test('clampAdhkarVolume bounds volume cleanly between 0 and 1', () => {
  assert.equal(clampAdhkarVolume(-0.5), 0);
  assert.equal(clampAdhkarVolume(1.8), 1);
  assert.equal(clampAdhkarVolume(0.654), 0.65);
  assert.equal(clampAdhkarVolume(Number.NaN), 0.85);
});

test('hisn-adhkar.json includes real English translations and chapter titles merged from Islamic-Pro-azkar-API', () => {
  const withEn = hisnRaw.filter((h) => Boolean(h.translationEn && h.translationEn.trim().length > 5));
  assert.ok(withEn.length >= 266, `Expected >=266 English translations, got ${withEn.length}`);
  const ch1 = mapHisnJsonToDhikrItems(hisnRaw).find((d) => d.id === 'hisn-1-1');
  assert.ok(ch1);
  assert.equal(ch1.translationEn.startsWith('Hisn al-Muslim ·'), false);
  assert.ok(ch1.translationEn.includes('Allah'));
});

test('Turkish (tr) is configured as the 10th language with zero corrupted MyMemory warnings', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 10);
  const trMeta = SUPPORTED_LANGUAGES.find((l) => l.code === 'tr');
  assert.ok(trMeta);
  assert.equal(trMeta.dir, 'ltr');

  const trLabels = getLabels('tr');
  assert.equal(trLabels.navAdhkar, 'Zikir ve Dualar');

  const corrupted = hisnRaw.filter((h) =>
    /MYMEMORY WARNING|MYMEMORY\.TRANSLATED\.NET/i.test(
      `${h.chapterTitleTr ?? ''} ${h.translationTr ?? ''} ${h.chapterTitleEn ?? ''} ${h.translationEn ?? ''}`
    )
  );
  assert.equal(corrupted.length, 0, 'No MyMemory quota warning strings should exist in hisn-adhkar.json');

  const withTr = hisnRaw.filter((h) => Boolean(h.translationTr && h.translationTr.trim().length > 5));
  assert.equal(withTr.length, 56);

  const ch1 = mapHisnJsonToDhikrItems(hisnRaw).find((d) => d.id === 'hisn-1-1');
  assert.ok(ch1?.translations?.tr && ch1.translations.tr.trim().length > 5);
});

test('independent Adhkar and Quranic Dua reciter slots never override each other', () => {
  const generalCov = countReciterCoverage(fullCatalog, 'hamad_alduraihim', {}, 'general');
  assert.equal(generalCov.total, 340);
  assert.equal(generalCov.matched, 331);
  assert.equal(generalCov.missing, 9);

  const husaryCov = countReciterCoverage(fullCatalog, 'husary_quran', {}, 'quranic');
  assert.equal(husaryCov.total, 24);
  assert.equal(husaryCov.matched, 24);
  assert.equal(husaryCov.missing, 0);

  const dailyItem = fullCatalog.find((d) => d.reviewed && !isQuranicDuaItem(d) && d.audioUrl);
  const quranicItem = fullCatalog.find((d) => d.reviewed && isQuranicDuaItem(d));
  assert.ok(dailyItem && quranicItem);

  const dailyRes = resolveAdhkarAudio(dailyItem, 'hamad_alduraihim', {}, 'husary_quran');
  const quranicRes = resolveAdhkarAudio(quranicItem, 'hamad_alduraihim', {}, 'husary_quran');
  assert.equal(dailyRes?.reciterId, 'hamad_alduraihim');
  assert.equal(quranicRes?.reciterId, 'husary_quran');
  assert.ok(quranicRes?.url.includes('/Husary_128kbps/'));

  const switchedQuranic = resolveAdhkarAudio(dailyItem, 'hamad_alduraihim', {}, 'sudais_quran');
  assert.equal(switchedQuranic?.reciterId, 'hamad_alduraihim');
  const switchedQuranicDua = resolveAdhkarAudio(quranicItem, 'hamad_alduraihim', {}, 'sudais_quran');
  assert.equal(switchedQuranicDua?.reciterId, 'sudais_quran');
  assert.ok(switchedQuranicDua?.url.includes('/Abdurrahmaan_As-Sudais_192kbps/'));
});

test('IslamHouse chapter maps for Sulaiman Al-Shwehi (131 ch) and Faris Abbad (46 ch) resolve with zero fallback', () => {
  const shwehiMap = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/sulaiman-alshwehi-map.json'), 'utf8')
  ) as AdhkarChapterAudioMap;
  const farisMap = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/faris-abbad-map.json'), 'utf8')
  ) as AdhkarChapterAudioMap;

  const maps = {
    sulaiman_alshwehi: shwehiMap,
    faris_abbad: farisMap,
  };

  assert.equal(Object.keys(shwehiMap.chapters).length, 131);
  assert.equal(Object.keys(farisMap.chapters).length, 46);

  const shCov = countReciterCoverage(fullCatalog, 'sulaiman_alshwehi', maps, 'general');
  assert.equal(shCov.matched, 321);
  assert.equal(shCov.total, 340);

  const faCov = countReciterCoverage(fullCatalog, 'faris_abbad', maps, 'general');
  assert.equal(faCov.matched, 139);
  assert.equal(faCov.total, 340);

  // Strict zero-fallback: chapter 4 is not recorded by Faris Abbad -> must return null
  const ch4Item = hisnItems.find((d) => d.chapterId === 4);
  assert.ok(ch4Item);
  assert.equal(resolveAdhkarAudio(ch4Item, 'faris_abbad', maps), null);

  // Chapter 1 (Morning & Evening) IS recorded by both Sheikhs
  const ch1Item = hisnItems.find((d) => d.chapterId === 1);
  assert.ok(ch1Item);
  assert.equal(resolveAdhkarAudio(ch1Item, 'sulaiman_alshwehi', maps)?.scope, 'chapter');
  assert.equal(resolveAdhkarAudio(ch1Item, 'faris_abbad', maps)?.scope, 'chapter');
});
