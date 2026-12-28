import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {AUTHENTIC_ADHKAR} from '../data/adhkarData';
import {
  ADHAN_SOUND_PRESETS,
  IQAMAH_CALLERS,
  IQAMAH_SOUND_PRESETS,
  ISTIGHFAR_SALAWAT_AUDIO_URL,
  MUEZZINS,
  NOTIFICATION_SOUND_PRESETS,
  TAKBEER_PRESETS,
  TASBEEH_PHRASES,
} from '../data/audioCatalog';
import {
  getAyahRecitationAudioUrl,
  getPresetAudioUrl,
  normalizeNotificationSoundId,
} from './audioSynth';

test('audioSynth module contains zero AI TTS or oscillator synthesizer code', () => {
  const source = fs.readFileSync(path.resolve('src/utils/audioSynth.ts'), 'utf8');
  assert.equal(/speechSynthesis|SpeechSynthesisUtterance/i.test(source), false);
  assert.equal(/translate\.google\.com\/translate_tts/i.test(source), false);
  assert.equal(/createOscillator|AudioContext/i.test(source), false);
});

test('normalizeNotificationSoundId preserves authentic and user sounds and migrates legacy synthetic IDs', () => {
  assert.equal(normalizeNotificationSoundId('default_muezzin'), 'default_muezzin');
  assert.equal(normalizeNotificationSoundId('makkah_takbeer'), 'makkah_takbeer');
  assert.equal(normalizeNotificationSoundId('madinah_takbeer'), 'madinah_takbeer');
  assert.equal(normalizeNotificationSoundId('istighfar_salawat', 'default_muezzin'), 'default_muezzin');
  assert.equal(ADHAN_SOUND_PRESETS.some((p) => (p.id as string) === 'istighfar_salawat'), false);
  assert.equal(IQAMAH_SOUND_PRESETS.some((p) => (p.id as string) === 'istighfar_salawat'), false);
  assert.equal(normalizeNotificationSoundId('user:track-1'), 'user:track-1');
  assert.equal(normalizeNotificationSoundId('muezzin:abdulmajid_sarihi'), 'muezzin:abdulmajid_sarihi');
  assert.equal(normalizeNotificationSoundId('iqamah:iqamah_hadrawi'), 'iqamah:iqamah_hadrawi');
  assert.equal(getPresetAudioUrl('iqamah:iqamah_hadrawi'), null);
  assert.equal(normalizeNotificationSoundId('sanctuary_chime', 'default_muezzin'), 'default_muezzin');
  assert.equal(normalizeNotificationSoundId('default_iqamah', 'iqamah:iqamah_hadrawi'), 'iqamah:iqamah_hadrawi');
  assert.equal(normalizeNotificationSoundId('iqamah:iqamah_haramain', 'iqamah:iqamah_hadrawi'), 'iqamah:iqamah_hadrawi');
  assert.equal(normalizeNotificationSoundId('medina_bell', 'iqamah:iqamah_hadrawi'), 'iqamah:iqamah_hadrawi');
  assert.equal(IQAMAH_SOUND_PRESETS.some((p) => (p.id as string) === 'default_iqamah'), false);
  assert.equal(NOTIFICATION_SOUND_PRESETS.some((p) => (p.id as string) === 'default_iqamah'), false);
  assert.equal(IQAMAH_CALLERS.some((c) => c.id === 'iqamah_haramain'), false);
  assert.equal(normalizeNotificationSoundId('spoken_reminder', 'default_muezzin'), 'default_muezzin');
});

test('getAyahRecitationAudioUrl formats surah and ayah numbers into 6-digit EveryAyah MP3 URLs', () => {
  assert.equal(
    getAyahRecitationAudioUrl(2, 153),
    'https://everyayah.com/data/Alafasy_128kbps/002153.mp3'
  );
  assert.equal(
    getAyahRecitationAudioUrl(114, 6),
    'https://everyayah.com/data/Alafasy_128kbps/114006.mp3'
  );
});

test('all 36 Muezzins (24 local + 12 verified Islam Mate streams), 6 Iqamah callers, and 25 Tasbeeh phrases are valid', () => {
  assert.equal(MUEZZINS.length, 36, `Expected 36 Muezzins, got ${MUEZZINS.length}`);
  assert.equal(IQAMAH_CALLERS.length, 6, `Expected 6 Iqamah callers, got ${IQAMAH_CALLERS.length}`);
  assert.equal(TASBEEH_PHRASES.length, 25, `Expected 25 Tasbeeh phrases, got ${TASBEEH_PHRASES.length}`);

  const catalogText = fs.readFileSync(path.resolve('src/data/audioCatalog.ts'), 'utf8');
  assert.equal(/تسجيل حقيقي|تسجيل بشري حقيقي|صوت حقيقي|بصوت بشري حقيقي/.test(catalogText), false);

  const remoteMuezzinUrls = MUEZZINS.map((m) => m.audioUrl).filter(
    (u): u is string => Boolean(u && !u.startsWith('/audio/'))
  );
  assert.equal(remoteMuezzinUrls.length, 12);
  for (const url of remoteMuezzinUrls) {
    assert.ok(
      url.startsWith(
        'https://huggingface.co/datasets/elprofessorai/islam-mate-data/resolve/main/adhan/audio/'
      ),
      `Unexpected remote muezzin URL: ${url}`
    );
  }

  const localAudioUrls = [
    ISTIGHFAR_SALAWAT_AUDIO_URL,
    ...MUEZZINS.map((m) => m.audioUrl).filter((u): u is string => Boolean(u && u.startsWith('/audio/'))),
    ...IQAMAH_CALLERS.map((q) => q.audioUrl).filter((u): u is string => Boolean(u)),
    ...TAKBEER_PRESETS.map((t) => t.audioUrl).filter((u): u is string => Boolean(u)),
    ...TASBEEH_PHRASES.map((p) => p.audioUrl).filter((u): u is string => Boolean(u)),
    ...NOTIFICATION_SOUND_PRESETS.filter((p) => p.id !== 'silent')
      .map((p) => getPresetAudioUrl(p.id))
      .filter((u): u is string => Boolean(u)),
  ];

  for (const url of localAudioUrls) {
    assert.ok(url.startsWith('/audio/'), `Expected local /audio/ path, got ${url}`);
    const filePath = path.resolve('public', url.slice(1));
    assert.ok(fs.existsSync(filePath), `Missing bundled MP3 file: ${filePath}`);
    const size = fs.statSync(filePath).size;
    assert.ok(size > 100_000, `Unexpectedly tiny audio file (${size} bytes): ${filePath}`);
  }
});

test('hisn-adhkar.json and AUTHENTIC_ADHKAR use authentic rn0x/Adhkar-json and EveryAyah recordings', () => {
  const hisnRaw = JSON.parse(
    fs.readFileSync(path.resolve('public/data/hisn-adhkar.json'), 'utf8')
  ) as Array<{audioUrl?: string}>;
  assert.equal(hisnRaw.length, 267);
  for (const entry of hisnRaw) {
    assert.ok(
      entry.audioUrl?.startsWith('https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/'),
      `Expected rn0x/Adhkar-json audioUrl, got ${entry.audioUrl}`
    );
  }

  const withAudio = AUTHENTIC_ADHKAR.filter((d) => Boolean(d.audioUrl));
  assert.ok(withAudio.length >= 60, `Expected >= 60 AUTHENTIC_ADHKAR items with real audio, got ${withAudio.length}`);
  assert.ok(AUTHENTIC_ADHKAR.find((d) => d.id === 'morning-1')?.audioUrl?.includes('rn0x/Adhkar-json'));
  assert.ok(AUTHENTIC_ADHKAR.find((d) => d.id === 'general-6')?.audioUrl?.includes('rn0x/Adhkar-json'));
});
