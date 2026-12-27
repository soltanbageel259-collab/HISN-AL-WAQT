import type {UserAudioTrack} from '../types';

const DB_NAME = 'hisn_al_waqt_offline_db';
const DB_VERSION = 1;
const STORE_QURAN_AUDIO = 'quran_audio';
const STORE_USER_AUDIO = 'user_audio';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QURAN_AUDIO)) {
        db.createObjectStore(STORE_QURAN_AUDIO, {keyPath: 'key'});
      }
      if (!db.objectStoreNames.contains(STORE_USER_AUDIO)) {
        db.createObjectStore(STORE_USER_AUDIO, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export function buildSurahAudioKey(reciterId: number, moshafId: number, surahNumber: number): string {
  return `${reciterId}:${moshafId}:${surahNumber}`;
}

export async function saveQuranSurahBlob(
  reciterId: number,
  moshafId: number,
  surahNumber: number,
  blob: Blob
): Promise<void> {
  const db = await openDb();
  const key = buildSurahAudioKey(reciterId, moshafId, surahNumber);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QURAN_AUDIO, 'readwrite');
    tx.objectStore(STORE_QURAN_AUDIO).put({
      key,
      reciterId,
      moshafId,
      surahNumber,
      blob,
      savedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getQuranSurahBlob(
  reciterId: number,
  moshafId: number,
  surahNumber: number
): Promise<Blob | null> {
  try {
    const db = await openDb();
    const key = buildSurahAudioKey(reciterId, moshafId, surahNumber);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_QURAN_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_QURAN_AUDIO).get(key);
      req.onsuccess = () => resolve(req.result?.blob ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listCachedSurahKeys(): Promise<string[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_QURAN_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_QURAN_AUDIO).getAllKeys();
      req.onsuccess = () => resolve((req.result as string[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveUserAudioTrack(
  track: UserAudioTrack,
  blob: Blob
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_USER_AUDIO, 'readwrite');
    tx.objectStore(STORE_USER_AUDIO).put({...track, blob});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listUserAudioTracks(): Promise<UserAudioTrack[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USER_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_USER_AUDIO).getAll();
      req.onsuccess = () => {
        const items = (req.result || []).map(({blob: _b, ...meta}) => meta as UserAudioTrack);
        resolve(items.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getUserAudioBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USER_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_USER_AUDIO).get(id);
      req.onsuccess = () => resolve(req.result?.blob ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteUserAudioTrack(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_USER_AUDIO, 'readwrite');
    tx.objectStore(STORE_USER_AUDIO).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
