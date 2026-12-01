import manifest from './audio-manifest.json';
import type { LocaleCode } from './locales';

export interface AudioManifestEntry {
  file: string;
  durationSeconds: number;
  sizeBytes: number;
}

export interface AudioManifest {
  entries: Partial<Record<LocaleCode, Record<string, AudioManifestEntry>>>;
}

export const audioManifest = manifest as AudioManifest;
const AUDIO_CACHE_NAME = 'shea-audio-v1';

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

async function getCachedAudio(file: string): Promise<Response | undefined> {
  if (typeof caches === 'undefined') {
    return undefined;
  }
  const cache = await caches.open(AUDIO_CACHE_NAME);
  return (await cache.match(file)) ?? undefined;
}

async function fetchAudio(file: string): Promise<Response | undefined> {
  if (!isOnline()) {
    return undefined;
  }
  try {
    const response = await fetch(file);
    if (!response.ok) {
      return undefined;
    }
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      await cache.put(file, response.clone());
    }
    return response;
  } catch {
    return undefined;
  }
}

export async function loadAudioFile(
  language: LocaleCode,
  key: string,
): Promise<string | null> {
  const entry = audioManifest.entries[language]?.[key];
  if (!entry || entry.sizeBytes <= 0 || entry.durationSeconds < 0) {
    return null;
  }

  const candidates = [
    entry.file.startsWith('/') ? entry.file : `/${entry.file}`,
    ...(entry.file.endsWith('.opus')
      ? [
          `/${entry.file
            .replace(/^\//, '')
            .replace(/\.opus$/, '.mp3')}`,
        ]
      : []),
  ];
  for (const file of candidates) {
    if (await getCachedAudio(file)) {
      return file;
    }
    if (await fetchAudio(file)) {
      return file;
    }
  }
  return null;
}

export async function cacheLanguageAudio(
  language: LocaleCode,
): Promise<void> {
  const keys = Object.keys(audioManifest.entries[language] ?? {});
  await Promise.all(keys.map((key) => loadAudioFile(language, key)));
}
