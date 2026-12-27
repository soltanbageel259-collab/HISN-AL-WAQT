// Authentic human audio playback helpers (zero AI/TTS or synthesized oscillator tones)

import type {BuiltinNotificationSoundId, PrayerNotificationSoundId} from '../types';

let activeClipAudio: HTMLAudioElement | null = null;

const VALID_BUILTIN_SOUNDS = new Set<BuiltinNotificationSoundId>([
  'default_muezzin',
  'default_iqamah',
  'makkah_takbeer',
  'madinah_takbeer',
  'silent',
]);

export function normalizeNotificationSoundId(
  soundId: string | undefined,
  fallback: BuiltinNotificationSoundId = 'default_muezzin'
): PrayerNotificationSoundId {
  if (!soundId) return fallback;
  if (
    soundId.startsWith('user:') ||
    soundId.startsWith('muezzin:') ||
    soundId.startsWith('iqamah:')
  ) {
    return soundId as PrayerNotificationSoundId;
  }
  if (VALID_BUILTIN_SOUNDS.has(soundId as BuiltinNotificationSoundId)) {
    return soundId as BuiltinNotificationSoundId;
  }
  return fallback;
}

export function getAyahRecitationAudioUrl(surah: number, ayah: number): string {
  const s = String(Math.max(1, Math.trunc(surah))).padStart(3, '0');
  const a = String(Math.max(1, Math.trunc(ayah))).padStart(3, '0');
  return `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`;
}

export function playAudioClip(
  url: string,
  options?: {volume?: number; rate?: number; onEnd?: () => void; onError?: () => void}
): HTMLAudioElement | null {
  if (typeof window === 'undefined' || !url) return null;
  try {
    stopAudioClip();
    const audio = new Audio(url);
    audio.volume = options?.volume ?? 0.85;
    audio.playbackRate = options?.rate ?? 1;
    activeClipAudio = audio;
    audio.onended = () => {
      if (activeClipAudio === audio) activeClipAudio = null;
      options?.onEnd?.();
    };
    audio.onerror = () => {
      if (activeClipAudio === audio) activeClipAudio = null;
      options?.onError?.();
    };
    audio.play().catch(() => {
      if (activeClipAudio === audio) activeClipAudio = null;
      options?.onError?.();
    });
    return audio;
  } catch {
    options?.onError?.();
    return null;
  }
}

export function getPresetAudioUrl(
  preset: PrayerNotificationSoundId,
  muezzinAudioUrl?: string
): string | null {
  if (
    preset.startsWith('user:') ||
    preset.startsWith('muezzin:') ||
    preset.startsWith('iqamah:')
  ) {
    return null;
  }
  switch (preset) {
    case 'default_muezzin':
      return muezzinAudioUrl || '/audio/adhan/abdul_basit.mp3';
    case 'default_iqamah':
      return '/audio/alerts/iqamah.mp3';
    case 'makkah_takbeer':
      return '/audio/takbeer/takbeer_makkah.mp3';
    case 'madinah_takbeer':
      return '/audio/takbeer/takbeer_madinah.mp3';
    case 'silent':
    default:
      return null;
  }
}

export function playNotificationPresetSound(
  preset: PrayerNotificationSoundId,
  options?: {volume?: number; muezzinAudioUrl?: string; onError?: () => void}
): void {
  const url = getPresetAudioUrl(preset, options?.muezzinAudioUrl);
  if (!url) return;
  playAudioClip(url, {
    volume: options?.volume ?? 0.85,
    onError: options?.onError,
  });
}

export function stopAudioClip(): void {
  if (activeClipAudio) {
    try {
      activeClipAudio.pause();
      activeClipAudio.src = '';
    } catch {
      // ignore
    }
    activeClipAudio = null;
  }
}
