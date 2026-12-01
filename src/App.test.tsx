import 'fake-indexeddb/auto';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { App } from './App';
import i18n, { changeAppLanguage, initializeI18n } from './i18n/config';
import common from './i18n/locales/en/common.json';
import setup from './i18n/locales/en/setup.json';
import wizard from './i18n/locales/en/wizard.json';
import batch from './i18n/locales/en/batch.json';
import errors from './i18n/locales/en/errors.json';
import sms from './i18n/locales/en/sms.json';
import { db } from './lib/db';
import { getVisibleLocales } from './i18n/locales';

const englishResources = { common, setup, wizard, batch, errors, sms };

beforeAll(async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const localeCache = new Map<string, Response>();
  vi.stubGlobal('caches', {
    match: async (key: string) => localeCache.get(String(key))?.clone(),
    open: async () => ({
      put: async (key: string, value: Response) => {
        localeCache.set(String(key), value.clone());
      },
    }),
  });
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
  await db.cooperativeProfile.clear();
});

afterEach(async () => {
  await changeAppLanguage('en');
});

function renderAt(path: string) {
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('app shell', () => {
  it('renders the landing page with its localized entry points', () => {
    const markup = renderAt('/');

    expect(markup).toContain(
      'A local record of how each batch of shea butter was prepared.',
    );
    expect(markup).toContain('For shea processors');
    expect(markup).toContain('For buyers');
    expect(markup).toContain('Open processor workspace');
    expect(markup).toContain('View batch records');
  });

  it.each([
    ['/app', 'This information stays on this device.'],
    ['/market', 'Buyer space'],
    ['/b/TEST-123', 'Batch passport'],
  ])('renders the %s placeholder route', (path, title) => {
    expect(renderAt(path)).toContain(title);
  });

  it('switches the language selector to Dagbani and falls back to English', async () => {
    await changeAppLanguage('dag');
    const markup = renderAt('/');

    if (getVisibleLocales().some((locale) => locale.code === 'dag')) {
      expect(markup).toContain(
        '<option value="dag" selected="">Dagbani (draft)</option>',
      );
    } else {
      expect(markup).not.toContain('value="dag"');
    }
    expect(markup).toContain(
      'A local record of how each batch of shea butter was prepared.',
    );
    expect(i18n.t('common:home.purpose')).toBe(
      'A local record of how each batch of shea butter was prepared.',
    );
  });
});
