import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import { Button } from './Button';
import { PageHeader } from './DesignSystem';
import { changeAppLanguage, LocaleUnavailableError } from '../i18n/config';
import { getVisibleLocales, isLocaleCode } from '../i18n/locales';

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
  const language = isLocaleCode(i18n.language ?? '') ? i18n.language : 'en';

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
      className={`flex min-h-touch items-center gap-2 text-sm font-semibold text-ink ${
        screen
          ? 'flex-col items-stretch text-lg'
          : 'max-sm:flex-col max-sm:items-stretch'
      }`}
    >
      <span className="flex items-center gap-2">
        <Languages aria-hidden="true" size={24} strokeWidth={1.75} />
        {t('common:language.select')}
      </span>
      <select
        aria-label={t('common:language.select')}
        className="form-control min-h-touch w-full text-base"
        onChange={(event) => void selectLanguage(event.currentTarget.value)}
        value={language}
      >
        {getVisibleLocales().map((locale) => {
          const label =
            locale.nativeName === locale.englishName
              ? locale.nativeName
              : `${locale.nativeName} (${locale.englishName})`;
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
      <section className="max-w-reading space-y-5">
        <PageHeader
          title={t('setup:languageTitle')}
          description={t('setup:languageDescription')}
        />
        {picker}
        <p aria-live="polite" className="min-h-6 text-base text-muted">
          {notice}
        </p>
        <Button className="w-full" disabled={!onContinue} onClick={onContinue}>
          {t('setup:continueLanguage')}
        </Button>
      </section>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      {picker}
      <span aria-live="polite" className="text-xs text-muted">
        {notice}
      </span>
    </div>
  );
}
