import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type {QuranInfoData, QuranSurah} from '../types';
import {stripLeadingBasmalah} from './mushafTracking';
import {
  buildEstimatedSurahTimeline,
  buildJuzHizbSchedule,
  evaluateRepeatStep,
  findActiveSyncPosition,
  getAdjacentAyahNumber,
  getAutoMushafBookMode,
  getPreferredMoshaf,
  getSpreadPagePair,
  getVerseStartSeconds,
  isPageVisibleInLayout,
  parseMp3QuranAyahTiming,
  parseQuranComChapterAudio,
  tokenizeVerseForWordSync,
} from './quranSync';

const AL_FATIHAH: QuranSurah = {
  number: 1,
  name: 'سُورَةُ ٱلْفَاتِحَةِ',
  englishName: 'Al-Faatiha',
  englishNameTranslation: 'The Opening',
  revelationType: 'Meccan',
  ayahs: [
    {n: 1, g: 1, j: 1, p: 1, t: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'},
    {n: 2, g: 2, j: 1, p: 1, t: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ'},
    {n: 3, g: 3, j: 1, p: 1, t: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'},
    {n: 4, g: 4, j: 1, p: 1, t: 'مَٰلِكِ يَوْمِ ٱلدِّينِ'},
    {n: 5, g: 5, j: 1, p: 1, t: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'},
    {n: 6, g: 6, j: 1, p: 1, t: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ'},
    {
      n: 7,
      g: 7,
      j: 1,
      p: 1,
      t: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
    },
  ],
};

test('parseQuranComChapterAudio extracts word segments & ignores 1-element metadata arrays', () => {
  const tl = parseQuranComChapterAudio(123, 123, 1, 7, {
    audio_file: {
      audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
      timestamps: [
        {verse_key: '1:1', timestamp_from: 0, timestamp_to: 4800, segments: [[1, 0, 900], [2]]},
        {
          verse_key: '1:2',
          timestamp_from: 5000,
          timestamp_to: 9500,
          segments: [
            [1, 5000, 6100],
            [2, 6100, 7100],
            [3, 7100, 8000],
            [4, 8000, 9400],
          ],
        },
        {verse_key: '1:3', timestamp_from: 9600, timestamp_to: 12500, segments: [[1, 9600, 11000]]},
        {verse_key: '1:4', timestamp_from: 12600, timestamp_to: 15800, segments: [[1, 12600, 13400]]},
        {verse_key: '1:5', timestamp_from: 16000, timestamp_to: 20500, segments: [[1, 16000, 17500]]},
        {verse_key: '1:6', timestamp_from: 20700, timestamp_to: 25000, segments: [[1, 20700, 22000]]},
      ],
    },
  });

  assert.ok(tl);
  assert.equal(tl.source, 'qurancom-segments');
  assert.equal(tl.hasWordTiming, true);
  assert.equal(tl.verses[0].segments.length, 1);

  // Word-by-word lookup on Al-Fatihah 1:2
  assert.equal(findActiveSyncPosition(tl, 5200)?.activeWordPosition, 1);
  assert.equal(findActiveSyncPosition(tl, 6400)?.activeWordPosition, 2);
  assert.equal(findActiveSyncPosition(tl, 7500)?.activeWordPosition, 3);
  assert.equal(findActiveSyncPosition(tl, 8800)?.activeWordPosition, 4);

  // Breathing gap between 1:1 end (4800) and 1:2 start (5000) holds Ayah 1 cleanly without flickering
  const gapPos = findActiveSyncPosition(tl, 4900);
  assert.equal(gapPos?.ayahNumber, 1);
  assert.equal(gapPos?.activeWordPosition, undefined);
});

test('parseQuranComChapterAudio rejects incomplete coverage & preserves verse-only without fake words', () => {
  const incomplete = parseQuranComChapterAudio(123, 123, 1, 7, {
    audio_file: {
      audio_url: 'https://example.com/1.mp3',
      timestamps: [{verse_key: '1:1', timestamp_from: 0, timestamp_to: 2000, segments: []}],
    },
  });
  assert.equal(incomplete, null);

  const verseOnly = parseQuranComChapterAudio(106, 106, 1, 7, {
    audio_file: {
      audio_url: 'https://example.com/tablawi-1.mp3',
      timestamps: AL_FATIHAH.ayahs.map((a, idx) => ({
        verse_key: `1:${a.n}`,
        timestamp_from: idx * 3000,
        timestamp_to: (idx + 1) * 3000,
        segments: [],
      })),
    },
  });
  assert.ok(verseOnly);
  assert.equal(verseOnly.hasWordTiming, false);
  assert.equal(verseOnly.source, 'qurancom-verses');
  const pos = findActiveSyncPosition(verseOnly, 4000);
  assert.equal(pos?.ayahNumber, 2);
  assert.equal(pos?.activeWordPosition, undefined);
});

test('parseMp3QuranAyahTiming filters ayah: 0 and sets hasWordTiming=false', () => {
  const tl = parseMp3QuranAyahTiming(102, 102, 1, 'https://server12.mp3quran.net/maher/001.mp3', [
    {ayah: 0, start_time: 0, end_time: 3200},
    {ayah: 1, start_time: 3200, end_time: 7000},
    {ayah: 2, start_time: 7100, end_time: 11200},
  ]);
  assert.ok(tl);
  assert.equal(tl.hasWordTiming, false);
  assert.equal(tl.verses.length, 2);
  assert.equal(getVerseStartSeconds(tl, 2), 7.1);
  assert.equal(findActiveSyncPosition(tl, 1000), null); // before Ayah 1
  assert.equal(findActiveSyncPosition(tl, 7500)?.ayahNumber, 2);
  assert.equal(findActiveSyncPosition(tl, 7500)?.activeWordPosition, undefined);
});

test('buildEstimatedSurahTimeline strictly sets hasWordTiming=false (never simulates word sync)', () => {
  const est = buildEstimatedSurahTimeline(999, 999, AL_FATIHAH, 'https://example.com/001.mp3', 42);
  assert.ok(est);
  assert.equal(est.hasWordTiming, false);
  assert.equal(est.source, 'estimated-verses');
  const pos = findActiveSyncPosition(est, 12000);
  assert.ok(pos);
  assert.equal(pos.activeWordPosition, undefined);
});

test('tokenizeVerseForWordSync keeps 1-based positions accurate around standalone waqf marks', () => {
  const verse22 = 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ';
  const tokens = tokenizeVerseForWordSync(verse22);
  assert.deepEqual(
    tokens.map((t) => [t.text, t.wordPosition]),
    [
      ['ذَٰلِكَ', 1],
      ['ٱلْكِتَٰبُ', 2],
      ['لَا', 3],
      ['رَيْبَ', 4],
      ['ۛ', undefined],
      ['فِيهِ', 5],
      ['ۛ', undefined],
      ['هُدًى', 6],
      ['لِّلْمُتَّقِينَ', 7],
    ]
  );
});

test('evaluateRepeatStep handles verse loop, range loop, and none', () => {
  const tl = parseMp3QuranAyahTiming(123, 123, 1, 'https://example.com/001.mp3', [
    {ayah: 1, start_time: 0, end_time: 4000},
    {ayah: 2, start_time: 4200, end_time: 8500},
    {ayah: 3, start_time: 8700, end_time: 12000},
    {ayah: 4, start_time: 12200, end_time: 16000},
  ]);

  assert.equal(
    evaluateRepeatStep({mode: 'none', timeline: tl, currentTimeMs: 8500}).action,
    'none'
  );
  assert.deepEqual(
    evaluateRepeatStep({
      mode: 'verse',
      timeline: tl,
      currentTimeMs: 8480,
      targetAyahNumber: 2,
    }),
    {action: 'seek', seekToSec: 4.2}
  );
  assert.deepEqual(
    evaluateRepeatStep({
      mode: 'range',
      timeline: tl,
      currentTimeMs: 11980,
      rangeStartAyah: 2,
      rangeEndAyah: 3,
    }),
    {action: 'seek', seekToSec: 4.2}
  );
});

test('getAdjacentAyahNumber steps prev/next cleanly', () => {
  assert.equal(getAdjacentAyahNumber(AL_FATIHAH, 1, 1), 2);
  assert.equal(getAdjacentAyahNumber(AL_FATIHAH, 1, -1), undefined);
  assert.equal(getAdjacentAyahNumber(AL_FATIHAH, 7, 1), undefined);
  assert.equal(getAdjacentAyahNumber(AL_FATIHAH, 4, -1), 3);
});

test('getSpreadPagePair & isPageVisibleInLayout match Madinah quran2leaf 2-page facing order', () => {
  assert.deepEqual(getSpreadPagePair(1), {
    rightPage: 1,
    leftPage: 2,
    spreadNumber: 1,
    totalSpreads: 302,
  });
  assert.deepEqual(getSpreadPagePair(2), {
    rightPage: 1,
    leftPage: 2,
    spreadNumber: 1,
    totalSpreads: 302,
  });
  assert.deepEqual(getSpreadPagePair(604), {
    rightPage: 603,
    leftPage: 604,
    spreadNumber: 302,
    totalSpreads: 302,
  });

  assert.equal(isPageVisibleInLayout(2, 1, 'mushaf_spread'), true);
  assert.equal(isPageVisibleInLayout(3, 1, 'mushaf_spread'), false);
  assert.equal(isPageVisibleInLayout(2, 1, 'mushaf'), false);
  assert.equal(isPageVisibleInLayout(50, 1, 'surah'), true);
});

test('getPreferredMoshaf prioritizes verified word-synced Hafs Moshaf over alternate Riwayah at index 0', () => {
  const mishary = {
    id: 123,
    moshaf: [
      {id: 124, name: 'الدوري عن الكسائي - مرتل', server: 'https://s/124/', surah_total: 114, surah_list: '1'},
      {id: 123, name: 'حفص عن عاصم - مرتل', server: 'https://s/123/', surah_total: 114, surah_list: '1'},
    ],
  };
  assert.equal(getPreferredMoshaf(mishary)?.id, 123);
  assert.equal(getPreferredMoshaf(mishary, 124)?.id, 124);
  // Stale selectedMoshafId from another reciter still resolves to 123 cleanly
  assert.equal(getPreferredMoshaf(mishary, 9999)?.id, 123);
});

test('getAutoMushafBookMode selects single page for short 1-page surahs and facing spread for 2+ page surahs', () => {
  assert.equal(getAutoMushafBookMode(AL_FATIHAH), 'mushaf');
  assert.equal(getAutoMushafBookMode(null), 'mushaf');

  const multiPageSurah: QuranSurah = {
    number: 67,
    name: 'سُورَةُ المُلْكِ',
    englishName: 'Al-Mulk',
    englishNameTranslation: 'The Sovereignty',
    revelationType: 'Meccan',
    ayahs: [
      {n: 1, g: 5242, j: 29, p: 562, t: 'تَبَارَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ'},
      {n: 16, g: 5257, j: 29, p: 563, t: 'ءَأَمِنتُم مَّن فِى ٱلسَّمَآءِ'},
    ],
  };
  assert.equal(getAutoMushafBookMode(multiPageSurah), 'mushaf_spread');
});

test('stripLeadingBasmalah strips shaddah/kasrah Basmalah variants on Surahs 95 & 97 while keeping Surahs 1 & 9 intact', () => {
  const s95a1 = 'بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلتِّينِ وَٱلزَّيْتُونِ';
  const s97a1 = 'بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّآ أَنزَلْنَٰهُ فِى لَيْلَةِ ٱلْقَدْرِ';
  const s1a1 = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  const s9a1 = 'بَرَآءَةٌ مِّنَ ٱللَّهِ وَرَسُولِهِۦ';

  assert.equal(stripLeadingBasmalah(95, 1, s95a1), 'وَٱلتِّينِ وَٱلزَّيْتُونِ');
  assert.equal(stripLeadingBasmalah(97, 1, s97a1), 'إِنَّآ أَنزَلْنَٰهُ فِى لَيْلَةِ ٱلْقَدْرِ');
  assert.equal(stripLeadingBasmalah(1, 1, s1a1), s1a1);
  assert.equal(stripLeadingBasmalah(9, 1, s9a1), s9a1);
});

test('bundled quran.json & quran-info.json pass full 6,236-ayah integrity and build 30 Juz × 60 Hizb × 4 Quarter schedule', () => {
  const quranRaw = fs.readFileSync(path.resolve('public/data/quran.json'), 'utf8');
  const infoRaw = fs.readFileSync(path.resolve('public/data/quran-info.json'), 'utf8');
  const surahs = (JSON.parse(quranRaw) as {surahs: QuranSurah[]}).surahs;
  const quranInfo = JSON.parse(infoRaw) as QuranInfoData;

  assert.equal(surahs.length, 114);
  let totalAyahs = 0;
  for (const s of surahs) {
    for (const a of s.ayahs) {
      totalAyahs += 1;
      assert.equal(a.t.includes('\uFFFD'), false, `Replacement char in ${s.number}:${a.n}`);
      assert.equal(a.t.includes('\u25CC'), false, `Dotted circle in ${s.number}:${a.n}`);
    }
  }
  assert.equal(totalAyahs, 6236);

  // Verify real Surahs 95 & 97 strip cleanly without losing verse body
  const s95 = surahs.find((s) => s.number === 95)!;
  const s97 = surahs.find((s) => s.number === 97)!;
  assert.equal(stripLeadingBasmalah(95, 1, s95.ayahs[0].t).startsWith('وَٱلتِّينِ'), true);
  assert.equal(stripLeadingBasmalah(97, 1, s97.ayahs[0].t).startsWith('إِنَّآ'), true);

  // Verify Al-Fatihah -> single page, Al-Baqarah -> two-page spread
  assert.equal(getAutoMushafBookMode(surahs[0]), 'mushaf');
  assert.equal(getAutoMushafBookMode(surahs[1]), 'mushaf_spread');

  // Verify 30 Juz × 2 Hizbs × 4 Quarters (rubNumber 1..240)
  const schedule = buildJuzHizbSchedule(surahs, quranInfo);
  assert.equal(schedule.length, 30);
  assert.equal(schedule[0].juzNumber, 1);
  assert.equal(schedule[0].startPage, 1);
  assert.equal(schedule[29].juzNumber, 30);

  const seenRubs = new Set<number>();
  for (const juz of schedule) {
    assert.equal(juz.hizbs.length, 2);
    for (const hizb of juz.hizbs) {
      assert.equal(hizb.quarters.length, 4);
      for (const q of hizb.quarters) {
        seenRubs.add(q.rubNumber);
        assert.ok(q.page >= 1 && q.page <= 604);
        assert.ok(q.surah >= 1 && q.surah <= 114);
      }
    }
  }
  assert.equal(seenRubs.size, 240);
});
