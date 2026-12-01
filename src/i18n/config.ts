import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import dag from './dag.json';
import en from './en.json';

const languageStorageKey = 'shea-batch-passport-language';

function getInitialLanguage(): 'en' | 'dag' {
  if (typeof window === 'undefined') {
    return 'en';
  }

  return window.localStorage.getItem(languageStorageKey) === 'dag'
    ? 'dag'
    : 'en';
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    dag: { translation: dag },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof window !== 'undefined') {
  i18n.on('languageChanged', (language) => {
    window.localStorage.setItem(languageStorageKey, language);
  });
}

export default i18n;
