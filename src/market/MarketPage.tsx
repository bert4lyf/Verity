import { useState, type FormEvent } from 'react';
import { ArrowRight, Barcode, MapPin, Search, Wheat } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { TrustLabel } from '../components/TrustLabel';
import { normalizeCode, validateCode } from '../lib/code';
import { demoMode, gradeLabels, loadBatches } from './catalog';
import { useCatalog } from './useCatalog';

export function MarketPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data, failed, retry } = useCatalog(loadBatches);
  const [code, setCode] = useState('');
  const [invalidCode, setInvalidCode] = useState(false);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [grade, setGrade] = useState('');
  const [trust, setTrust] = useState('');
  const [minimum, setMinimum] = useState('');
  const [sort, setSort] = useState('code');
  const regions = [...new Set(data?.map((batch) => batch.region))].sort();
  const term = query.trim().toLowerCase();
  const filtered = data
    ?.filter(
      (batch) =>
        [batch.code, batch.region, t(gradeLabels[batch.grade])].some((value) =>
          value.toLowerCase().includes(term),
        ) &&
        (!region || batch.region === region) &&
        (!grade || batch.grade === grade) &&
        (!trust || batch.trust_level === trust) &&
        batch.weight_kg >= Number(minimum),
    )
    .sort((a, b) =>
      sort === 'weight'
        ? b.weight_kg - a.weight_kg
        : a.code.localeCompare(b.code),
    );
  const number = new Intl.NumberFormat(i18n.resolvedLanguage);

  function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateCode(code).valid) {
      setInvalidCode(true);
      return;
    }
    void navigate(`/b/${encodeURIComponent(normalizeCode(code))}`);
  }

  function reset() {
    setQuery('');
    setRegion('');
    setGrade('');
    setTrust('');
    setMinimum('');
    setSort('code');
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-7 rounded-2xl bg-primary px-5 py-8 text-white sm:p-9 lg:grid-cols-[1fr_22rem] lg:items-center">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Wheat aria-hidden="true" size={19} />
            {t('common:market.title')}
          </div>
          <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-5xl">
            {t('common:market.headline')}
          </h1>
          <p className="mt-4 max-w-lg">{t('common:market.description')}</p>
        </div>
        <form
          className="min-w-0 rounded-xl bg-surface p-4 text-ink"
          onSubmit={lookup}
        >
          <label
            className="mb-2 flex items-center gap-2 font-semibold"
            htmlFor="market-code"
          >
            <Barcode aria-hidden="true" size={20} />
            {t('common:market.lookup')}
          </label>
          <div className="flex gap-2">
            <input
              className="form-control min-w-0 font-mono uppercase"
              id="market-code"
              placeholder="TAM-0417-K9"
              value={code}
              aria-invalid={invalidCode}
              aria-describedby={invalidCode ? 'market-code-error' : undefined}
              onChange={(event) => {
                setCode(event.target.value);
                setInvalidCode(false);
              }}
              required
              maxLength={40}
            />
            <button
              aria-label={t('common:market.openPassport')}
              className="grid min-h-touch min-w-12 place-items-center rounded bg-primary text-white hover:bg-primary-hover"
              type="submit"
            >
              <ArrowRight aria-hidden="true" size={22} />
            </button>
          </div>
          {invalidCode && (
            <p
              className="mt-2 text-sm text-error"
              id="market-code-error"
              role="alert"
            >
              {t('common:market.invalidCode')}
            </p>
          )}
        </form>
      </section>

      {demoMode && (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
          {t('common:market.demo')}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside
          className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-1"
          aria-label={t('common:market.filters')}
        >
          <div className="flex items-center justify-between sm:col-span-2 lg:col-span-1">
            <h2 className="font-semibold">{t('common:market.filters')}</h2>
            <button
              className="min-h-touch min-w-12 font-semibold text-primary hover:underline"
              onClick={reset}
              type="button"
            >
              {t('common:market.reset')}
            </button>
          </div>
          <label className="grid gap-1 text-sm font-semibold">
            {t('common:market.region')}
            <select
              className="form-control"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            >
              <option value="">{t('common:market.allRegions')}</option>
              {regions.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t('common:market.grade')}
            <select
              className="form-control"
              value={grade}
              onChange={(event) => setGrade(event.target.value)}
            >
              <option value="">{t('common:market.allGrades')}</option>
              {Object.entries(gradeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t('common:market.trustLevel')}
            <select
              className="form-control"
              value={trust}
              onChange={(event) => setTrust(event.target.value)}
            >
              <option value="">{t('common:market.anyTrust')}</option>
              <option value="self_declared">
                {t('common:trust.selfDeclared')}
              </option>
              <option value="evidence_backed">
                {t('common:trust.evidenceBacked')}
              </option>
              <option value="verified">{t('common:trust.verified')}</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t('common:market.minimum')}
            <input
              className="form-control"
              type="number"
              min="0"
              step="any"
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
            />
          </label>
        </aside>
        <section className="min-w-0 space-y-4">
          <h2 className="text-heading-md">{t('common:market.results')}</h2>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="relative block">
              <span className="sr-only">{t('common:market.search')}</span>
              <Search
                aria-hidden="true"
                size={19}
                className="pointer-events-none absolute left-3 top-4 text-muted"
              />
              <input
                className="form-control !pl-10"
                type="search"
                placeholder={t('common:market.search')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select
              aria-label={t('common:market.sort')}
              className="form-control"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="code">{t('common:market.sortCode')}</option>
              <option value="weight">{t('common:market.sortWeight')}</option>
            </select>
          </div>
          {failed ? (
            <div
              className="rounded-lg border border-border bg-surface p-6"
              role="alert"
            >
              <p>{t('common:market.failed')}</p>
              <button
                className="min-h-touch min-w-12 font-semibold text-primary"
                onClick={retry}
                type="button"
              >
                {t('common:market.retry')}
              </button>
            </div>
          ) : !filtered ? (
            <p role="status">{t('common:market.loading')}</p>
          ) : (
            <>
              <p className="text-sm text-muted" role="status">
                {t('common:market.count', { count: filtered.length })}
              </p>
              {filtered.length === 0 && (
                <p className="rounded-lg border border-border bg-surface p-6">
                  {t('common:market.empty')}
                </p>
              )}
              <ul
                className="grid gap-4 sm:grid-cols-2"
                aria-label={t('common:market.results')}
              >
                {filtered.map((batch) => (
                  <li
                    className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface"
                    key={batch.code}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-page p-4">
                      <span className="flex items-center gap-2 text-sm font-semibold text-muted">
                        <MapPin aria-hidden="true" size={16} />
                        {batch.region}
                      </span>
                      <span className="break-all font-mono text-sm font-semibold">
                        {batch.code}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col items-start gap-3 p-4">
                      <h3 className="text-heading-sm">
                        {t('common:market.product')}
                      </h3>
                      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="text-2xl font-bold">
                          {t('common:market.kg', {
                            amount: number.format(batch.weight_kg),
                          })}
                        </span>
                        <span className="text-sm text-muted">
                          {t(gradeLabels[batch.grade])}
                        </span>
                      </p>
                      <TrustLabel level={batch.trust_level} />
                      <Link
                        className="mt-auto flex min-h-touch w-full items-center justify-between gap-2 rounded border border-border px-3 font-semibold text-primary hover:bg-page"
                        to={`/b/${encodeURIComponent(batch.code)}`}
                      >
                        {t('common:market.openPassport')}{' '}
                        <ArrowRight aria-hidden="true" size={18} />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
