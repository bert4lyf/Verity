import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { ErrorSummary, Notice, PageHeader } from '../components/DesignSystem';
import { FormField, Select, TextField } from '../components/FormField';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { StatusLabel } from '../components/StatusLabel';
import { db, getCooperativeProfile, saveCooperativeProfile } from '../lib/db';
import { createBatch } from '../lib/batches';
import { suggestPrefix } from '../lib/code';
import { isLocaleCode } from '../i18n/locales';
import { normalizeUserText } from '../lib/evidence';
import { getBatchStageRecords, STAGE_ORDER } from '../lib/batches';
import { useLiveBatchSyncStatuses } from '../lib/sync/useLiveBatchSyncStatuses';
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
  const [submitted, setSubmitted] = useState(false);

  function updateName(value: string) {
    setName(normalizeUserText(value));
    if (!prefixEdited) {
      setPrefix(suggestPrefix(value));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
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
      window.dispatchEvent(new Event('cooperative-profile-updated'));
      onSaved(profile);
    } catch {
      setError(t('setup:profileError'));
    }
  }

  return (
    <section className="max-w-reading">
      <PageHeader
        title={t('setup:title')}
        description={t('setup:description')}
      />
      {error && <ErrorSummary>{error}</ErrorSummary>}
      <form
        className="space-y-5"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <FormField label={t('setup:cooperativeName')}>
          <TextField
            autoComplete="organization"
            onChange={(event) => updateName(event.currentTarget.value)}
            required
            value={name}
          />
        </FormField>
        <FormField label={t('setup:region')}>
          <Select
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
          </Select>
        </FormField>
        <FormField label={t('setup:prefix')}>
          <TextField
            autoCapitalize="characters"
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
            aria-invalid={submitted && !/^[A-Z]{3}$/.test(prefix)}
            value={prefix}
          />
        </FormField>
        <Button className="w-full" type="submit">
          {t('setup:saveProfile')}
        </Button>
      </form>
    </section>
  );
}

export function ProcessorPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CooperativeProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [languageChosen, setLanguageChosen] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [stageByBatch, setStageByBatch] = useState<Record<string, string>>({});
  const [showBatches, setShowBatches] = useState(false);
  const [error, setError] = useState('');
  const syncStatuses = useLiveBatchSyncStatuses(
    batches.map((batch) => batch.id),
  );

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

    return () => {
      active = false;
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
      .then(async (items) => {
        setBatches(items);
        const stages = await Promise.all(
          items.map(async (batch) => {
            const records = await getBatchStageRecords(batch.id);
            const count = records.length;
            const stage = count ? STAGE_ORDER[Math.min(count - 1, 4)] : null;
            return [
              batch.id,
              stage ? t(`wizard:${stage}`) : t('common:processor.notStarted'),
            ] as const;
          }),
        );
        setStageByBatch(Object.fromEntries(stages));
      })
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
        <LanguageSwitcher onContinue={() => setLanguageChosen(true)} screen />
      );
    }
    if (error) {
      return <ErrorSummary>{error}</ErrorSummary>;
    }
    return <CooperativeSetup onSaved={setProfile} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('common:processor.title')}
        description={t('common:processor.offlineHelp')}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Button className="w-full text-lg" onClick={() => void startBatch()}>
          {t('common:processor.startNewBatch')}
        </Button>
        <Button
          className="w-full text-lg"
          onClick={() => setShowBatches((shown) => !shown)}
          variant="secondary"
        >
          {t(
            showBatches
              ? 'common:processor.hideBatches'
              : 'common:processor.viewBatches',
          )}
        </Button>
      </div>
      {error && (
        <Notice kind="error" role="alert">
          {error}
        </Notice>
      )}
      {showBatches && (
        <section
          aria-label={t('common:processor.myBatches')}
          className="space-y-2"
        >
          <h2 className="text-heading-md">{t('common:processor.myBatches')}</h2>
          {batches.length === 0 ? (
            <p className="border-y border-border py-4">
              {t('common:processor.noBatches')}
            </p>
          ) : (
            batches.map((batch) => (
              <button
                className="flex min-h-touch w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-transparent py-4 text-left"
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
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block break-all font-mono text-sm font-semibold">
                    {t('common:processor.batchId')}: {batch.id}
                  </span>
                  {batch.code && (
                    <span className="block break-all font-mono text-sm font-semibold">
                      {t('wizard:codeTitle')}: {batch.code}
                    </span>
                  )}
                  {!batch.code && (
                    <span className="block text-base text-muted">
                      {t('common:processor.noCode')}
                    </span>
                  )}
                  <span className="block text-base text-muted">
                    {t('common:processor.batchRowDescription', {
                      status: t(
                        batch.status === 'packed'
                          ? 'common:processor.packed'
                          : 'common:processor.inProgress',
                      ),
                      stage:
                        stageByBatch[batch.id] ??
                        t('common:processor.notStarted'),
                    })}
                  </span>
                  <span className="block text-base text-muted">
                    {formatDate(batch.createdAt)}
                  </span>
                </span>
                <StatusLabel
                  status={syncStatuses[batch.id] ?? batch.syncStatus}
                />
              </button>
            ))
          )}
        </section>
      )}
    </div>
  );
}
