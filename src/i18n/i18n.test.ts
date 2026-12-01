import 'fake-indexeddb/auto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import common from './locales/en/common.json';
import setup from './locales/en/setup.json';
import wizard from './locales/en/wizard.json';
import batch from './locales/en/batch.json';
import errors from './locales/en/errors.json';
import sms from './locales/en/sms.json';
import {
  changeAppLanguage,
  initializeI18n,
  LocaleUnavailableError,
  restoreSavedLanguage,
} from './config';
import { getVisibleLocales, localeRegistry } from './locales';
import { findTranslationIssues } from './translation-validation.mjs';
import { getPreferredLanguage, saveLanguagePreference } from '../lib/db';
import { normalizeUserText } from '../lib/evidence';
import i18n from './config';

const englishResources = { common, setup, wizard, batch, errors, sms };
const localeCache = new Map<string, Response>();

function makeCacheStorage() {
  return {
    match: async (key: string) => localeCache.get(String(key))?.clone(),
    open: async () => ({
      put: async (key: string, value: Response) => {
        localeCache.set(String(key), value.clone());
      },
    }),
  };
}

beforeAll(async () => {
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('caches', makeCacheStorage());
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const match = /\/i18n\/([a-z]{2,3})\/([a-z]+)\.json$/.exec(String(input));
      const body =
        match?.[1] === 'en'
          ? englishResources[match[2] as keyof typeof englishResources]
          : {};
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
  await initializeI18n('en');
});

beforeEach(async () => {
  localeCache.clear();
  await (await import('../lib/db')).db.cooperativeProfile.clear();
  vi.stubGlobal('navigator', { onLine: true });
  await initializeI18n('en');
});

describe('multilingual platform', () => {
  it('falls back to English for missing local-language keys', async () => {
    await changeAppLanguage('dag');
    expect(i18n.t('common:home.title')).toBe('Every batch has a story.');
  });

  it('uses a neutral placeholder instead of rendering a raw key', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const value = i18n.t('common:missing.translation');
    expect(value).toBe('—');
    expect(value).not.toContain('missing.translation');
    warning.mockRestore();
  });

  it('persists and restores language from the cooperativeProfile Dexie table', async () => {
    await saveLanguagePreference('kus');
    expect(await getPreferredLanguage()).toBe('kus');
    expect(await restoreSavedLanguage()).toBe('kus');
    expect(i18n.language).toBe('kus');
  });

  it('uses the cached locale after going offline and reloading', async () => {
    await changeAppLanguage('en');
    await changeAppLanguage('dag');
    vi.stubGlobal('navigator', { onLine: false });
    expect(await restoreSavedLanguage()).toBe('dag');
    expect(i18n.language).toBe('dag');
  });

  it('keeps the active language when an uncached language is selected offline', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockClear();
    vi.stubGlobal('navigator', { onLine: false });
    await expect(changeAppLanguage('wlx')).rejects.toBeInstanceOf(
      LocaleUnavailableError,
    );
    expect(i18n.language).toBe('en');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('normalizes user-entered strings to NFC', () => {
    expect(normalizeUserText('e\u0301')).toBe('é');
  });

  it('detects interpolation, NFC, and forbidden-word errors', () => {
    expect(findTranslationIssues('Hello {{name}}', 'Bonjour {{name}}')).toEqual(
      [],
    );
    expect(
      findTranslationIssues(
        'Hello {{name}}',
        'Cafe\u0301 {{other}} is certified',
      ),
    ).toEqual([
      'not NFC-normalized',
      'contains forbidden English word',
      'interpolation variables do not match English',
    ]);
  });

  it('keeps draft-language visibility controlled by the environment flag', () => {
    const drafts = localeRegistry.filter((locale) => locale.status === 'draft');
    expect(drafts).toHaveLength(8);
    expect(drafts.every((locale) => !locale.hasAudio)).toBe(true);
    if (import.meta.env.VITE_SHOW_DRAFT_LANGUAGES === 'true') {
      expect(getVisibleLocales()).toHaveLength(9);
    } else {
      expect(getVisibleLocales().map((locale) => locale.code)).toEqual(['en']);
    }
  });
});
