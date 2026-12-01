import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { StatusPill } from '../components/StatusPill';
import { db } from '../lib/db';
import { createBatch } from '../lib/batches';
import { suggestPrefix } from '../lib/code';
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
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [prefix, setPrefix] = useState('');
  const [prefixEdited, setPrefixEdited] = useState(false);
  const [error, setError] = useState('');

  function updateName(value: string) {
    setName(value);
    if (!prefixEdited) {
      setPrefix(suggestPrefix(value));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!name.trim() || !isRegion(region) || !/^[A-Z]{3}$/.test(prefix)) {
      setError(t('processor.profileError'));
      return;
    }

    const profile: CooperativeProfile = {
      id: 'local',
      name: name.trim(),
      region,
      prefix,
      createdAt: new Date().toISOString(),
    };
    try {
      await db.cooperativeProfile.put(profile);
      onSaved(profile);
    } catch {
      setError(t('processor.profileError'));
    }
  }

  return (
    <Card className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">{t('processor.setupTitle')}</h1>
        <p className="mt-2 text-body-lg">{t('processor.setupDescription')}</p>
      </div>
      <form
        className="space-y-5"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('processor.cooperativeName')}</span>
          <input
            autoComplete="organization"
            className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
            onChange={(event) => updateName(event.currentTarget.value)}
            required
            value={name}
          />
        </label>
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('processor.region')}</span>
          <select
            className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
            onChange={(event) => setRegion(event.currentTarget.value)}
            required
            value={region}
          >
            <option value="">{t('regions.choose')}</option>
            {regions.map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-2 text-lg font-semibold">
          <span>{t('processor.prefix')}</span>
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
          {t('processor.saveProfile')}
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
  const [batches, setBatches] = useState<Batch[]>([]);
  const [showBatches, setShowBatches] = useState(false);
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  );
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void db.cooperativeProfile
      .get('local')
      .then((stored) => {
        if (active) {
          setProfile(stored ?? null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setError(t('processor.profileError'));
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
      .catch(() => setError(t('processor.batchError')));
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
      setError(t('processor.batchError'));
    }
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(i18n.resolvedLanguage, {
      dateStyle: 'medium',
    }).format(new Date(date));
  }

  if (!loaded) {
    return <p aria-live="polite">{t('processor.setupDescription')}</p>;
  }

  if (!profile) {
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
          <h1 className="text-3xl font-extrabold">{t('processor.title')}</h1>
        </div>
        <StatusPill status={isOnline ? 'online' : 'offline'} />
      </div>
      <p className="text-base text-earth-700">{t('processor.offlineHelp')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          className="min-h-20 w-full text-xl"
          onClick={() => void startBatch()}
        >
          <span aria-hidden="true" className="mr-3 text-3xl">
            🌰
          </span>
          {t('processor.newBatch')}
        </Button>
        <Button
          className="min-h-20 w-full text-xl"
          onClick={() => setShowBatches((shown) => !shown)}
          variant="secondary"
        >
          <span aria-hidden="true" className="mr-3 text-3xl">
            📋
          </span>
          {t('processor.myBatches')}
        </Button>
      </div>
      {error && (
        <p aria-live="polite" className="rounded-lg bg-red-50 p-3 text-red-900">
          {error}
        </p>
      )}
      {showBatches && (
        <section aria-label={t('processor.myBatches')} className="space-y-3">
          <h2 className="text-2xl font-bold">{t('processor.myBatches')}</h2>
          {batches.length === 0 ? (
            <Card>
              <p className="text-body-lg">{t('processor.noBatches')}</p>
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
                    {batch.code || t('processor.noCode')}
                  </span>
                  <span className="block text-sm text-earth-700">
                    {t(
                      batch.status === 'packed'
                        ? 'processor.packed'
                        : 'processor.inProgress',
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
