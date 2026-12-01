import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { StatusPill } from '../components/StatusPill';
import { TrustBadge } from '../components/TrustBadge';
import { db } from '../lib/db';
import { getBatchStageRecords } from '../lib/batches';
import { verifyEvidence } from '../lib/evidence';
import type { Batch, MediaBlob, StageName, StageRecord } from '../types';

function formatField(
  record: StageRecord | undefined,
  key: string,
  t: (key: string) => string,
): string {
  const found = record?.data?.[key];
  if (found === null || found === undefined || found === '') {
    return '';
  }
  if (key === 'unit' && found === 'bags') {
    return t('wizard.bags');
  }
  if (key === 'unit' && found === 'kg') {
    return t('wizard.kilograms');
  }
  if (key === 'containerType') {
    return t(`wizard.${found}`);
  }
  if (key === 'grade') {
    return t(
      `wizard.grade${String(found).replace(/^./, (letter) => letter.toUpperCase())}`,
    );
  }
  return String(found);
}

const fieldDefinitions: Array<{
  label: string;
  stage: StageName | 'batch';
  key: string;
}> = [
  { label: 'batchDetail.sourceArea', stage: 'source', key: 'area' },
  { label: 'batchDetail.quantity', stage: 'source', key: 'quantity' },
  {
    label: 'batchDetail.collectionDate',
    stage: 'source',
    key: 'collectionDate',
  },
  { label: 'batchDetail.dryingStart', stage: 'drying', key: 'dryingStart' },
  { label: 'batchDetail.dryingEnd', stage: 'drying', key: 'dryingEnd' },
  {
    label: 'batchDetail.roastingDuration',
    stage: 'roasting',
    key: 'roastingDuration',
  },
  { label: 'batchDetail.netWeight', stage: 'batch', key: 'netWeightKg' },
  {
    label: 'batchDetail.containerCount',
    stage: 'batch',
    key: 'containerCount',
  },
  { label: 'batchDetail.containerType', stage: 'batch', key: 'containerType' },
  { label: 'batchDetail.grade', stage: 'batch', key: 'grade' },
  { label: 'batchDetail.memberCount', stage: 'batch', key: 'memberCount' },
];

export function BatchDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [records, setRecords] = useState<StageRecord[]>([]);
  const [media, setMedia] = useState<MediaBlob[]>([]);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [integrity, setIntegrity] = useState<'passed' | 'failed' | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const found = await db.batches.get(id ?? '');
        if (!found) {
          navigate('/app', { replace: true });
          return;
        }
        if (found.status !== 'packed') {
          navigate(`/app/batch/${found.id}`, { replace: true });
          return;
        }
        const [stageRecords, stageMedia] = await Promise.all([
          getBatchStageRecords(found.id),
          db.mediaBlobs.where('batchId').equals(found.id).toArray(),
        ]);
        if (!active) {
          return;
        }
        setBatch(found);
        setRecords(stageRecords);
        setMedia(stageMedia);
        setPreviewUrls(
          Object.fromEntries(
            stageMedia.map((item) => [item.id, URL.createObjectURL(item.blob)]),
          ),
        );
        setLoaded(true);
      } catch {
        navigate('/app', { replace: true });
      }
    }
    void load();

    return () => {
      active = false;
    };
  }, [id, navigate]);

  useEffect(
    () => () => {
      Object.values(previewUrls).forEach((url) => URL.revokeObjectURL(url));
    },
    [previewUrls],
  );

  async function checkIntegrity() {
    const ids = records
      .map((record) => record.localMediaId)
      .filter((localMediaId): localMediaId is string => localMediaId !== null);
    const results = await Promise.all(ids.map(verifyEvidence));
    setIntegrity(
      ids.length > 0 && results.every(Boolean) ? 'passed' : 'failed',
    );
  }

  function recordFor(stage: StageName) {
    return records.find((record) => record.stage === stage);
  }

  if (!loaded || !batch) {
    return <p aria-live="polite">{t('batchDetail.title')}</p>;
  }

  const stages: StageName[] = [
    'source',
    'drying',
    'roasting',
    'kneading_boiling',
    'packing',
  ];

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">
              {t('batchDetail.title')}
            </h1>
            <p className="mt-2 break-all text-4xl font-extrabold tracking-wider">
              {batch.code}
            </p>
          </div>
          <TrustBadge level={batch.trustLevel} />
        </div>
        <StatusPill status={batch.syncStatus} />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-2xl font-bold">{t('batchDetail.facts')}</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          {fieldDefinitions.map(({ label, stage, key }) => {
            const record = stage === 'batch' ? undefined : recordFor(stage);
            const detailValue =
              stage === 'batch'
                ? key === 'containerType' || key === 'grade'
                  ? t(
                      key === 'containerType'
                        ? `wizard.${batch[key]}`
                        : `wizard.grade${batch.grade === 'unsure' ? 'Unsure' : batch.grade}`,
                    )
                  : String(batch[key as keyof Batch])
                : formatField(record, key, t);
            if (!detailValue) {
              return null;
            }
            return (
              <div className="rounded-lg bg-earth-50 p-3" key={key}>
                <dt className="font-semibold text-earth-700">{t(label)}</dt>
                <dd className="mt-1 break-words text-lg">{detailValue}</dd>
              </div>
            );
          })}
        </dl>
      </Card>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">{t('batchDetail.timeline')}</h2>
        {stages.map((stage, index) => {
          const record = recordFor(stage);
          const stageMedia = media.filter(
            (item) => item.stageRecordId === record?.id,
          );
          const stageRecords = records.filter((item) => item.stage === stage);
          const skipped = stageRecords.some((item) => item.skipped);
          return (
            <Card className="space-y-3" key={stage}>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-earth-100 text-2xl font-bold"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-xl font-bold">{t(`wizard.${stage}`)}</h3>
                  {record && (
                    <p className="text-sm text-earth-700">
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(record.capturedAt))}
                    </p>
                  )}
                </div>
              </div>
              {skipped ? (
                <div className="rounded-lg bg-amber-50 p-3 text-amber-950">
                  <p>{t('batchDetail.skipped')}</p>
                  {record?.skipReason && (
                    <p className="mt-1">
                      {t('batchDetail.skipReason')}:{' '}
                      {t(
                        `wizard.skip${record.skipReason.replace(/(^|_)([a-z])/g, (_, _separator: string, letter: string) => letter.toUpperCase())}`,
                      )}
                    </p>
                  )}
                </div>
              ) : stageMedia.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {stageMedia.map((item) =>
                    item.mediaType === 'photo' ? (
                      <img
                        alt={t(`wizard.${stage}`)}
                        className="aspect-square w-full rounded-lg object-cover"
                        key={item.id}
                        src={previewUrls[item.id]}
                      />
                    ) : (
                      <video
                        aria-label={t(`wizard.${stage}`)}
                        className="max-h-64 w-full rounded-lg"
                        controls
                        key={item.id}
                        src={previewUrls[item.id]}
                      />
                    ),
                  )}
                </div>
              ) : (
                <p className="text-earth-700">{t('batchDetail.noEvidence')}</p>
              )}
            </Card>
          );
        })}
      </section>

      {import.meta.env.DEV && (
        <Card className="space-y-3">
          <Button className="w-full" onClick={() => void checkIntegrity()}>
            {t('batchDetail.integrityCheck')}
          </Button>
          {integrity && (
            <p
              aria-live="polite"
              className={
                integrity === 'passed'
                  ? 'rounded-lg bg-green-50 p-3 text-green-950'
                  : 'rounded-lg bg-red-50 p-3 text-red-950'
              }
            >
              {t(
                integrity === 'passed'
                  ? 'batchDetail.integrityPassed'
                  : 'batchDetail.integrityFailed',
              )}
            </p>
          )}
        </Card>
      )}

      <Button
        className="w-full"
        onClick={() => navigate('/app')}
        variant="secondary"
      >
        {t('batchDetail.goToBatches')}
      </Button>
    </div>
  );
}
