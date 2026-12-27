import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {AUTHENTIC_ADHKAR} from '../data/adhkarData';
import {
  HADITH_COLLECTIONS,
  ISLAMIC_REFERENCE_BOOKS,
  PILLARS_OF_IMAN,
  PILLARS_OF_ISLAM,
} from '../data/islamicLibraryData';
import type {DhikrItem, HisnRawEntry} from '../types';

function normalizeAr(s: string): string {
  return (s || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

test('adhkar-org-extra.json contains unique, authentic, non-duplicate entries', () => {
  const extra = JSON.parse(
    fs.readFileSync(path.resolve('public/data/adhkar-org-extra.json'), 'utf8')
  ) as DhikrItem[];
  const hisn = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as HisnRawEntry[];

  assert.ok(extra.length >= 10);

  const ids = new Set<string>();
  const existingNorm = [
    ...hisn.map((h) => normalizeAr(h.arabic)),
    ...AUTHENTIC_ADHKAR.map((a) => normalizeAr(a.arabic)),
  ];

  for (const item of extra) {
    assert.equal(ids.has(item.id), false, `Duplicate extra id: ${item.id}`);
    ids.add(item.id);
    assert.ok(item.arabic.trim().length > 5);
    assert.equal(item.reviewed, true);
    const n = normalizeAr(item.arabic);
    assert.equal(
      existingNorm.includes(n),
      false,
      `Exact duplicate Arabic found in adhkar-org-extra.json: ${item.id}`
    );
  }
});

test('bundled offline Hadith datasets and compact index are valid', () => {
  const nawawi = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hadith-nawawi.json'), 'utf8')
  ) as {hadiths: {hadithnumber: number; text: string}[]};
  const qudsi = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hadith-qudsi.json'), 'utf8')
  ) as {hadiths: {hadithnumber: number; text: string}[]};
  const dehlawi = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hadith-dehlawi.json'), 'utf8')
  ) as {hadiths: {hadithnumber: number; text: string}[]};
  const index = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hadith-index.json'), 'utf8')
  ) as Record<string, {lastHadith: number; sections: Record<string, string>}>;

  assert.equal(nawawi.hadiths.length, 42);
  assert.equal(qudsi.hadiths.length, 40);
  assert.equal(dehlawi.hadiths.length, 40);

  for (const col of HADITH_COLLECTIONS) {
    assert.ok(index[col.id], `Missing index entry for ${col.id}`);
    assert.ok(index[col.id].lastHadith > 0);
  }
});

test('Islamic library catalogs and Aqeedah pillars are strictly deduplicated', () => {
  const colIds = new Set(HADITH_COLLECTIONS.map((c) => c.id));
  assert.equal(colIds.size, HADITH_COLLECTIONS.length);

  const bookIds = new Set(ISLAMIC_REFERENCE_BOOKS.map((b) => b.id));
  assert.equal(bookIds.size, ISLAMIC_REFERENCE_BOOKS.length);

  const bookTitles = new Set(ISLAMIC_REFERENCE_BOOKS.map((b) => normalizeAr(b.titleAr)));
  assert.equal(bookTitles.size, ISLAMIC_REFERENCE_BOOKS.length);

  assert.equal(PILLARS_OF_IMAN.length, 6);
  assert.equal(PILLARS_OF_ISLAM.length, 5);
});
