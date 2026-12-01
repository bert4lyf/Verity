import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import i18n from './i18n/config';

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

    expect(markup).toContain('Every batch has a story.');
    expect(markup).toContain('I am a processor');
    expect(markup).toContain('I am a buyer');
  });

  it.each([
    ['/app', 'This information stays on this device.'],
    ['/market', 'Buyer space'],
    ['/b/TEST-123', 'Batch passport'],
  ])('renders the %s placeholder route', (path, title) => {
    expect(renderAt(path)).toContain(title);
  });

  it('switches the language selector to Dagbani', async () => {
    await i18n.changeLanguage('dag');
    const markup = renderAt('/');

    expect(markup).toContain(
      '<option value="dag" selected="">Dagbani</option>',
    );
    await i18n.changeLanguage('en');
  });
});
