import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localeNamespaces, localeRegistry } from './locales';

interface TranslationRow {
  namespace: string;
  key: string;
  english: string;
  selected: string;
}

interface LanguageCoverage {
  code: string;
  nativeName: string;
  englishName: string;
  status: string;
  coverage: number;
}

type Resource = Record<string, unknown>;

function flattenStrings(value: Resource, prefix = ''): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      return [[path, child]];
    }
    if (child && typeof child === 'object' && !Array.isArray(child)) {
      return flattenStrings(child as Resource, path);
    }
    return [];
  });
}

async function loadResource(
  language: string,
  namespace: string,
): Promise<Resource> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}i18n/${language}/${namespace}.json`,
  );
  if (!response.ok) {
    throw new Error('translation_data_unavailable');
  }
  return (await response.json()) as Resource;
}

export function I18nDevPage() {
  const { i18n, t } = useTranslation();
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [coverage, setCoverage] = useState<LanguageCoverage[]>([]);
  const [error, setError] = useState(false);
  const selectedLanguage = i18n.language ?? 'en';

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [english, languages] = await Promise.all([
          Promise.all(
            localeNamespaces.map(
              async (namespace) =>
                [namespace, await loadResource('en', namespace)] as const,
            ),
          ),
          Promise.all(
            localeRegistry.map(async (locale) => {
              const resources = await Promise.all(
                localeNamespaces.map((namespace) =>
                  loadResource(locale.code, namespace),
                ),
              );
              const englishResources = await Promise.all(
                localeNamespaces.map((namespace) =>
                  loadResource('en', namespace),
                ),
              );
              const total = englishResources.reduce(
                (count, resource) => count + flattenStrings(resource).length,
                0,
              );
              const translated = resources.reduce(
                (count, resource) =>
                  count +
                  flattenStrings(resource).filter(([, value]) => value !== '')
                    .length,
                0,
              );
              return {
                code: locale.code,
                nativeName: locale.nativeName,
                englishName: locale.englishName,
                status: locale.status,
                coverage: total ? (translated / total) * 100 : 100,
              };
            }),
          ),
        ]);
        if (!active) {
          return;
        }
        const englishMap = Object.fromEntries(english);
        const nextRows = localeNamespaces.flatMap((namespace) => {
          const resource = englishMap[namespace];
          if (!resource) {
            return [];
          }
          return flattenStrings(resource).map(([key, englishText]) => ({
            namespace,
            key,
            english: englishText,
            selected: t(`${namespace}:${key}`, { lng: selectedLanguage }),
          }));
        });
        setRows(nextRows);
        setCoverage(languages);
      } catch {
        if (active) {
          setError(true);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [selectedLanguage, t]);

  if (error) {
    return <p role="alert">{t('errors:devI18nLoadFailed')}</p>;
  }

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">{t('common:devI18n.title')}</h1>
      <section className="panel space-y-4 p-4 sm:p-6">
        <h2 className="text-2xl font-bold">{t('common:devI18n.coverage')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {coverage.map((language) => (
            <div
              className="border border-border bg-surface p-3"
              key={language.code}
            >
              <p className="font-bold">
                {language.nativeName} ({language.englishName})
              </p>
              <p>
                {t('common:devI18n.status')}:{' '}
                {t(`common:language.${language.status}`)}
              </p>
              <p>
                {t('common:devI18n.coverage')}: {language.coverage.toFixed(1)}%
              </p>
            </div>
          ))}
        </div>
      </section>
      <section className="panel space-y-3 p-4 sm:p-6">
        <p className="break-words text-xl font-bold">
          {t('common:devI18n.specialCharacters')}: ɛ ɔ ŋ ɣ ʒ ɩ ʋ Ɛ Ɔ Ŋ Ɣ
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-strong-border">
                <th className="p-2">{t('common:devI18n.namespace')}</th>
                <th className="p-2">{t('common:devI18n.key')}</th>
                <th className="p-2">{t('common:devI18n.english')}</th>
                <th className="p-2">{t('common:devI18n.selected')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  className="border-b border-border align-top"
                  key={`${row.namespace}:${row.key}`}
                >
                  <td className="p-2">{row.namespace}</td>
                  <td className="p-2">{row.key}</td>
                  <td className="p-2">{row.english}</td>
                  <td className="p-2">{row.selected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
