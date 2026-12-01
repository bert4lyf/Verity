import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { cacheLanguageAudio } from './audio';
import {
  isLocaleCode,
  localeNamespaces,
  type LocaleCode,
  type LocaleNamespace,
} from './locales';
import { getPreferredLanguage, saveLanguagePreference } from '../lib/db';

const LOCALE_CACHE_NAME = 'shea-locale-v1';
const MISSING_TRANSLATION = '—';
const devMode = import.meta.env.DEV;
let initialized = false;

export class LocaleUnavailableError extends Error {
  constructor() {
    super('locale_unavailable_offline');
    this.name = 'LocaleUnavailableError';
  }
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

function localeUrl(language: LocaleCode, namespace: LocaleNamespace): string {
  const base = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}i18n/${language}/${namespace}.json`;
}

async function readCachedLocale(
  url: string,
): Promise<Record<string, unknown> | null> {
  if (typeof caches === 'undefined') {
    return null;
  }
  const response = await caches.match(url, { ignoreSearch: true });
  return response
    ? (await response.json() as Record<string, unknown>)
    : null;
}

async function fetchLocale(
  language: LocaleCode,
  namespace: LocaleNamespace,
  requireCached: boolean,
): Promise<Record<string, unknown>> {
  const url = localeUrl(language, namespace);
  const cached = await readCachedLocale(url);
  if (cached) {
    return cached;
  }
  if (requireCached || !isOnline()) {
    throw new LocaleUnavailableError();
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`locale_fetch_failed:${language}:${namespace}`);
  }
  const value = (await response.json()) as Record<string, unknown>;
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(LOCALE_CACHE_NAME);
    await cache.put(url, new Response(JSON.stringify(value), {
      headers: { 'Content-Type': 'application/json' },
    }));
  }
  return value;
}

async function loadLanguageResources(
  language: LocaleCode,
  requireCached = false,
): Promise<Record<LocaleNamespace, Record<string, unknown>>> {
  const entries = await Promise.all(
    localeNamespaces.map(async (namespace) => [
      namespace,
      await fetchLocale(language, namespace, requireCached),
    ] as const),
  );
  return Object.fromEntries(entries) as Record<
    LocaleNamespace,
    Record<string, unknown>
  >;
}

function addLanguageResources(
  language: LocaleCode,
  resources: Record<LocaleNamespace, Record<string, unknown>>,
): void {
  for (const namespace of localeNamespaces) {
    i18n.addResourceBundle(language, namespace, resources[namespace], true, true);
  }
}

export async function initializeI18n(
  preferredLanguage: string | undefined,
): Promise<LocaleCode> {
  const selected: LocaleCode =
    preferredLanguage && isLocaleCode(preferredLanguage)
      ? preferredLanguage
      : 'en';
  let activeLanguage: LocaleCode = selected;
  let resources: Record<
    string,
    Record<LocaleNamespace, Record<string, unknown>>
  >;

  try {
    const englishResources = await loadLanguageResources('en');
    resources = { en: englishResources };
    if (selected !== 'en') {
      const selectedResources = await loadLanguageResources(selected);
      resources[selected] = selectedResources;
    }
  } catch (error) {
    if (devMode) {
      console.warn('Could not restore the saved language; using English.', error);
    }
    activeLanguage = 'en';
    resources = { en: await loadLanguageResources('en') };
  }

  if (initialized) {
    for (const [language, languageResources] of Object.entries(resources)) {
      if (isLocaleCode(language)) {
        addLanguageResources(language, languageResources);
      }
    }
    await i18n.changeLanguage(activeLanguage);
    return activeLanguage;
  }

  i18n.use(initReactI18next);
  await i18n.init({
    lng: activeLanguage,
    fallbackLng: 'en',
    ns: [...localeNamespaces],
    defaultNS: 'common',
    resources,
    interpolation: { escapeValue: false },
    returnEmptyString: false,
    parseMissingKeyHandler: (key) => {
      if (devMode) {
        console.warn(`Missing translation: ${key}`);
      }
      return MISSING_TRANSLATION;
    },
  });
  initialized = true;
  return activeLanguage;
}

export async function changeAppLanguage(
  language: LocaleCode,
): Promise<void> {
  if (!initialized) {
    throw new Error('i18n_not_initialized');
  }
  if (language === i18n.language) {
    await saveLanguagePreference(language);
    return;
  }

  const requireCached = !isOnline();
  const resources = await loadLanguageResources(language, requireCached);
  if (typeof caches === 'undefined' && language !== 'en') {
    throw new Error('locale_cache_unavailable');
  }
  addLanguageResources(language, resources);
  await saveLanguagePreference(language);
  await i18n.changeLanguage(language);
  if (isOnline()) {
    void cacheLanguageAudio(language).catch((error: unknown) => {
      if (devMode) {
        console.warn('Could not cache language audio.', error);
      }
    });
  }
}

export async function restoreSavedLanguage(): Promise<LocaleCode> {
  let preferred: string | undefined;
  try {
    preferred = await getPreferredLanguage();
  } catch (error) {
    if (devMode) {
      console.error('Could not read the saved language from local storage.', error);
    }
  }
  return initializeI18n(preferred);
}

export default i18n;
