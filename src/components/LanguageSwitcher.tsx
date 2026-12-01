import { useTranslation } from 'react-i18next';

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const language = i18n.resolvedLanguage?.startsWith('dag') ? 'dag' : 'en';

  return (
    <label className="flex min-h-touch items-center gap-2 text-sm font-semibold text-earth-900">
      <span>{t('language.select')}</span>
      <select
        aria-label={t('language.select')}
        className="min-h-touch rounded-lg border border-earth-300 bg-white px-3 text-base"
        onChange={(event) => {
          void i18n.changeLanguage(event.target.value);
        }}
        value={language}
      >
        <option value="en">{t('language.english')}</option>
        <option value="dag">{t('language.dagbani')}</option>
      </select>
    </label>
  );
}
