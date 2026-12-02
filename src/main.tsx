import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import '@fontsource/noto-sans/latin-ext-600.css';
import '@fontsource/noto-sans/latin-ext-400.css';
import '@fontsource/noto-sans/latin-ext-700.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-700.css';
import './styles.css';
import { restoreSavedLanguage } from './i18n/config';
import { startConnectivityMonitor } from './lib/sync/connectivity';
import { startSyncRunner } from './lib/sync/runner';

async function startApp() {
  await restoreSavedLanguage();
  startConnectivityMonitor();
  await startSyncRunner();
  registerSW({ immediate: true });
  const root = document.getElementById('root');
  if (!root) {
    throw new Error('Missing application root element.');
  }
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
}

void startApp().catch((error: unknown) => {
  console.error('Application startup failed.', error);
});
