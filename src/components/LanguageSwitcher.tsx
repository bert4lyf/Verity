import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Card } from './Card';
import {
  changeAppLanguage,
  LocaleUnavailableError,
} from '../i18n/config';
import {
  getVisibleLocales,
  isLocaleCode,
} from '../i18n/locales';

interface LanguageSwitcherProps {
  screen?: boolean;
  onContinue?: () => void;
}

export function LanguageSwitcher({
  screen = false,
  onContinue,
}: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation();
  const [notice, setNotice] = useState('');
  const language = isLocaleCode(i18n.language ?? '')
    ? i18n.language
    : 'en';

  async function selectLanguage(value: string) {
    if (!isLocaleCode(value)) {
      return;
    }
    setNotice('');
    try {
      await changeAppLanguage(value);
      setNotice(t('common:language.savedOffline'));
    } catch (error) {
      setNotice(
        error instanceof LocaleUnavailableError
          ? t('common:language.uncachedOffline')
          : t('common:language.saveError'),
      );
    }
  }

  const picker = (
    <label
      className={`flex min-h-touch items-center gap-2 text-sm font-semibold text-earth-900 ${
        screen ? 'flex-col items-stretch text-lg' : ''
      }`}
    >
      <span>{t('common:language.select')}</span>
      <select
        aria-label={t('common:language.select')}
        className="min-h-touch rounded-lg border border-earth-300 bg-white px-3 text-base"
        onChange={(event) => void selectLanguage(event.currentTarget.value)}
        value={language}
      >
        {getVisibleLocales().map((locale) => {
          const label =
            locale.nativeName === locale.englishName
              ? locale.nativeName
              : `${locale.nativeName} — ${locale.englishName}`;
          return (
            <option key={locale.code} value={locale.code}>
              {label}
              {locale.status === 'draft'
                ? ` (${t('common:language.draft')})`
                : ''}
            </option>
          );
        })}
      </select>
    </label>
  );

  if (screen) {
    return (
      <Card className="space-y-5">
        <div>
          <h1 className="text-3xl font-extrabold">
            {t('setup:languageTitle')}
          </h1>
          <p className="mt-2 text-body-lg">
            {t('setup:languageDescription')}
          </p>
        </div>
        {picker}
        <p aria-live="polite" className="min-h-6 text-sm text-earth-700">
          {notice}
        </p>
        <Button
          className="w-full"
          disabled={!onContinue}
          onClick={onContinue}
        >
          {t('setup:continueLanguage')}
        </Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      {picker}
      <span aria-live="polite" className="text-xs text-earth-700">
        {notice}
      </span>
    </div>
  );
}
