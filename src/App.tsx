import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Route, Routes } from 'react-router-dom';
import { HomePage } from './app/HomePage';
import { NotFoundPage } from './app/NotFoundPage';
import { ProcessorPage } from './app/ProcessorPage';
import { BatchWizardPage } from './app/BatchWizardPage';
import { BatchDetailPage } from './app/BatchDetailPage';
import { SiteLayout } from './components/SiteLayout';
import { MarketPage } from './market/MarketPage';
import { PassportPage } from './passport/PassportPage';
import { I18nDevPage } from './i18n/I18nDevPage';

export function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    document.title = i18n.t('common:app.name');
    document.documentElement.lang = i18n.resolvedLanguage ?? 'en';
  }, [i18n, i18n.resolvedLanguage]);

  return (
    <SiteLayout>
      <Routes>
        <Route element={<HomePage />} path="/" />
        <Route element={<ProcessorPage />} path="/app" />
        <Route element={<BatchWizardPage />} path="/app/batch/:id" />
        <Route element={<BatchDetailPage />} path="/app/batch/:id/view" />
        <Route element={<MarketPage />} path="/market" />
        <Route element={<PassportPage />} path="/b/:code" />
        {import.meta.env.DEV && (
          <Route element={<I18nDevPage />} path="/dev/i18n" />
        )}
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
    </SiteLayout>
  );
}
