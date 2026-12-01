import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { StatusPill } from '../components/StatusPill';
import {
  db,
  getCooperativeProfile,
  saveCooperativeProfile,
} from '../lib/db';
import { createBatch } from '../lib/batches';
import { suggestPrefix } from '../lib/code';
import { isLocaleCode } from '../i18n/locales';
import { normalizeUserText } from '../lib/evidence';
import type { Batch, CooperativeProfile } from '../types';

const regions = [
  ['Northern', 'regions.northern'],
  ['Upper East', 'regions.upperEast'],
  ['Upper West', 'regions.upperWest'],
  ['Savannah', 'regions.savannah'],
  ['North East', 'regions.northEast'],
] as const;

function isRegion(value: string): boolean {
  return regions.some(([region]) => region === value);
}

function CooperativeSetup({
  onSaved,
}: {
  onSaved: (profile: CooperativeProfile) => void;
}) {
  const { i18n, t } = useTranslation();
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [prefix, setPrefix] = useState('');
  const [prefixEdited, setPrefixEdited] = useState(false);
  const [error, setError] = useState('');

  function updateName(value: string) {
    setName(normalizeUserText(value));
    if (!prefixEdited) {
      setPrefix(suggestPrefix(value));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!name.trim() || !isRegion(region) || !/^[A-Z]{3}$/.test(prefix)) {
      setError(t('setup:profileError'));
      return;
    }

    const language = i18n.language ?? 'en';
    const profile: CooperativeProfile = {
      id: 'local',
      name: normalizeUserText(name.trim()),
      region,
      prefix,
      createdAt: new Date().toISOString(),
      language: isLocaleCode(language) ? language : 'en',
    };
    try {
      await saveCooperativeProfile(profile);
      onSaved(profile);
    } catch {
      setError(t('setup:profileError'));
    }
  }

  return (
    <Card className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">{t('setup:title')}</h1>
        <p className="mt-2 text-body-lg">{t('setup:description')}</p>
      </div>
      <form
        className="space-y-5"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('setup:cooperativeName')}</span>
          <input
            autoComplete="organization"
            className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
            onChange={(event) => updateName(event.currentTarget.value)}
            required
            value={name}
          />
        </label>
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('setup:region')}</span>
          <select
            className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
            onChange={(event) => setRegion(event.currentTarget.value)}
            required
            value={region}
          >
            <option value="">{t('common:regions.choose')}</option>
            {regions.map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('setup:prefix')}</span>
          <input
            autoCapitalize="characters"
            className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4 uppercase"
            maxLength={3}
            onChange={(event) => {
              setPrefixEdited(true);
              setPrefix(
                event.currentTarget.value
                  .toUpperCase()
                  .replace(/[^A-Z]/g, '')
                  .slice(0, 3),
              );
            }}
            pattern="[A-Za-z]{3}"
            required
            value={prefix}
          />
        </label>
        {error && (
          <p
            aria-live="polite"
            className="rounded-lg bg-red-50 p-3 text-red-900"
          >
            {error}
          </p>
        )}
        <Button className="w-full" type="submit">
          {t('setup:saveProfile')}
        </Button>
      </form>
    </Card>
  );
}

export function ProcessorPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CooperativeProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [languageChosen, setLanguageChosen] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [showBatches, setShowBatches] = useState(false);
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  );
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getCooperativeProfile()
      .then((stored) => {
        if (active) {
          setProfile(stored ?? null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setError(t('setup:profileError'));
          setLoaded(true);
        }
      });

    const updateStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);

    return () => {
      active = false;
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, [t]);

  useEffect(() => {
    if (!profile || !showBatches) {
      return;
    }
    void db.batches
      .where('cooperativeId')
      .equals(profile.id)
      .toArray()
      .then((items) =>
        items.sort((left, right) =>
          right.createdAt.localeCompare(left.createdAt),
        ),
      )
      .then(setBatches)
      .catch(() => setError(t('common:processor.batchError')));
  }, [profile, showBatches, t]);

  async function startBatch() {
    if (!profile) {
      return;
    }
    setError('');
    try {
      const batch = await createBatch(profile);
      navigate(`/app/batch/${batch.id}`);
    } catch {
      setError(t('common:processor.batchError'));
    }
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(i18n.resolvedLanguage, {
      dateStyle: 'medium',
    }).format(new Date(date));
  }

  if (!loaded) {
    return <p aria-live="polite">{t('setup:description')}</p>;
  }

  if (!profile) {
    if (!languageChosen) {
      return (
        <LanguageSwitcher
          onContinue={() => setLanguageChosen(true)}
          screen
        />
      );
    }
    if (error) {
      return (
        <Card>
          <p aria-live="polite" className="text-red-900">
            {error}
          </p>
        </Card>
      );
    }
    return <CooperativeSetup onSaved={setProfile} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-earth-700">{profile.name}</p>
          <h1 className="text-3xl font-extrabold">{t('common:processor.title')}</h1>
        </div>
        <StatusPill status={isOnline ? 'online' : 'offline'} />
      </div>
      <p className="text-base text-earth-700">{t('common:processor.offlineHelp')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          className="min-h-20 w-full text-xl"
          onClick={() => void startBatch()}
        >
          <span aria-hidden="true" className="mr-3 text-3xl">
            🌰
          </span>
          {t('common:processor.newBatch')}
        </Button>
        <Button
          className="min-h-20 w-full text-xl"
          onClick={() => setShowBatches((shown) => !shown)}
          variant="secondary"
        >
          <span aria-hidden="true" className="mr-3 text-3xl">
            📋
          </span>
          {t('common:processor.myBatches')}
        </Button>
      </div>
      {error && (
        <p aria-live="polite" className="rounded-lg bg-red-50 p-3 text-red-900">
          {error}
        </p>
      )}
      {showBatches && (
        <section aria-label={t('common:processor.myBatches')} className="space-y-3">
          <h2 className="text-2xl font-bold">{t('common:processor.myBatches')}</h2>
          {batches.length === 0 ? (
            <Card>
              <p className="text-body-lg">{t('common:processor.noBatches')}</p>
            </Card>
          ) : (
            batches.map((batch) => (
              <button
                className="flex min-h-touch w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-earth-200 bg-white p-4 text-left shadow-sm"
                key={batch.id}
                onClick={() =>
                  navigate(
                    batch.status === 'packed'
                      ? `/app/batch/${batch.id}/view`
                      : `/app/batch/${batch.id}`,
                  )
                }
                type="button"
              >
                <span className="space-y-1">
                  <span className="block text-lg font-bold">
                    {batch.code || t('common:processor.noCode')}
                  </span>
                  <span className="block text-sm text-earth-700">
                    {t(
                      batch.status === 'packed'
                        ? 'common:processor.packed'
                        : 'common:processor.inProgress',
                    )}{' '}
                    · {formatDate(batch.createdAt)}
                  </span>
                </span>
                <StatusPill status={batch.syncStatus} />
              </button>
            ))
          )}
        </section>
      )}
    </div>
  );
}
