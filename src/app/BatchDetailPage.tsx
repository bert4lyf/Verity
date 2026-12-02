import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import {
  Notice,
  PageHeader,
  SummaryList,
  Timeline,
  TimelineItem,
} from '../components/DesignSystem';
import { StatusLabel } from '../components/StatusLabel';
import { TrustLabel } from '../components/TrustLabel';
import { db } from '../lib/db';
import { getBatchStageRecords } from '../lib/batches';
import { useLiveBatchSyncStatuses } from '../lib/sync/useLiveBatchSyncStatuses';
import { verifyEvidence } from '../lib/evidence';
import type { Batch, MediaBlob, StageName, StageRecord } from '../types';

function formatField(
  record: StageRecord | undefined,
  key: string,
  t: (key: string) => string,
): string {
  const found =
    record?.data?.[key] ??
    (key === 'collectorPhone' ? record?.data?.collectorNumber : undefined);
  if (found === null || found === undefined || found === '') {
    return '';
  }
  if (key === 'unit' && found === 'bags') {
    return t('wizard:bags');
  }
  if (key === 'unit' && found === 'kg') {
    return t('wizard:kilograms');
  }
  if (key === 'containerType') {
    return t(`wizard:${found}`);
  }
  if (key === 'grade') {
    return t(
      `wizard:grade${String(found).replace(/^./, (letter) => letter.toUpperCase())}`,
    );
  }
  return String(found);
}

const fieldDefinitions: Array<{
  label: string;
  stage: StageName | 'batch';
  key: string;
}> = [
  { label: 'batch:sourceArea', stage: 'source', key: 'area' },
  { label: 'batch:quantity', stage: 'source', key: 'quantity' },
  {
    label: 'batch:collectionDate',
    stage: 'source',
    key: 'collectionDate',
  },
  {
    label: 'batch:collectorName',
    stage: 'source',
    key: 'collectorName',
  },
  {
    label: 'batch:collectorPhone',
    stage: 'source',
    key: 'collectorPhone',
  },
  { label: 'batch:dryingStart', stage: 'drying', key: 'dryingStart' },
  { label: 'batch:dryingEnd', stage: 'drying', key: 'dryingEnd' },
  {
    label: 'batch:roastingDuration',
    stage: 'roasting',
    key: 'roastingDuration',
  },
  { label: 'batch:netWeight', stage: 'batch', key: 'netWeightKg' },
  {
    label: 'batch:containerCount',
    stage: 'batch',
    key: 'containerCount',
  },
  { label: 'batch:containerType', stage: 'batch', key: 'containerType' },
  { label: 'batch:grade', stage: 'batch', key: 'grade' },
  { label: 'batch:memberCount', stage: 'batch', key: 'memberCount' },
];

export function BatchDetailPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [records, setRecords] = useState<StageRecord[]>([]);
  const [media, setMedia] = useState<MediaBlob[]>([]);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [integrity, setIntegrity] = useState<'passed' | 'failed' | null>(null);
  const syncStatuses = useLiveBatchSyncStatuses(id ? [id] : []);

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
    return <p aria-live="polite">{t('batch:title')}</p>;
  }

  const stages: StageName[] = [
    'source',
    'drying',
    'roasting',
    'kneading_boiling',
    'packing',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <div>
            <p className="mb-1 text-base font-semibold">{t('wizard:codeTitle')}</p>
            <span className="break-all font-mono text-[32px] font-bold leading-tight tracking-[0.08em] sm:text-[40px] sm:tracking-[0.12em] [font-variant-numeric:tabular-nums]">
              {batch.code}
            </span>
          </div>
        }
        description={t('batch:title')}
      />
      <section className="space-y-2 border-b border-border pb-5">
        <TrustLabel level={batch.trustLevel} />
        <p className="max-w-reading text-base text-muted">
          {t('common:passport.trustExplanation')}
        </p>
        <StatusLabel status={syncStatuses[batch.id] ?? batch.syncStatus} />
      </section>

      <section className="space-y-2">
        <h2 className="text-heading-md">{t('batch:facts')}</h2>
        <SummaryList
          items={fieldDefinitions.flatMap(({ label, stage, key }) => {
            const record = stage === 'batch' ? undefined : recordFor(stage);
            const detailValue =
              stage === 'batch'
                ? key === 'containerType' || key === 'grade'
                  ? t(
                      key === 'containerType'
                        ? `wizard:${batch[key]}`
                        : `wizard:grade${batch.grade === 'unsure' ? 'Unsure' : batch.grade}`,
                    )
                  : String(batch[key as keyof Batch])
                : formatField(record, key, t);
            return detailValue ? [{ label: t(label), value: detailValue }] : [];
          })}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-heading-md">{t('batch:timeline')}</h2>
        <Timeline>
          {stages.map((stage) => {
            const record = recordFor(stage);
            const stageMedia = media.filter(
              (item) => item.stageRecordId === record?.id,
            );
            const skipped = records.some(
              (item) => item.stage === stage && item.skipped,
            );
            return (
              <TimelineItem className="space-y-2" key={stage}>
                <h3 className="text-heading-sm">{t(`wizard:${stage}`)}</h3>
                {record && (
                  <p className="text-base text-muted">
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(record.capturedAt))}
                  </p>
                )}
                {skipped ? (
                  <Notice kind="warning">
                    <p>{t('batch:skipped')}</p>
                    {record?.skipReason && (
                      <p>
                        {t('batch:skipReasonText', {
                          label: t('batch:skipReason'),
                          reason: t(
                            `wizard:skip${record.skipReason.replace(/(^|_)([a-z])/g, (_, _separator: string, letter: string) => letter.toUpperCase())}`,
                          ),
                        })}
                      </p>
                    )}
                  </Notice>
                ) : stageMedia.length ? (
                  <div className="flex flex-wrap gap-3">
                    {stageMedia.map((item) =>
                      item.mediaType === 'photo' ? (
                        <img
                          alt={t(`wizard:${stage}`)}
                          className="h-20 w-20 border border-border object-cover"
                          key={item.id}
                          src={previewUrls[item.id]}
                        />
                      ) : (
                        <video
                          aria-label={t(`wizard:${stage}`)}
                          className="max-h-48 max-w-full"
                          controls
                          key={item.id}
                          src={previewUrls[item.id]}
                        />
                      ),
                    )}
                  </div>
                ) : (
                  <p className="text-muted">{t('batch:noEvidence')}</p>
                )}
                <p className="text-base text-muted">
                  {t(
                    record?.lat !== null &&
                      record?.lat !== undefined &&
                      record?.lng !== null &&
                      record?.lng !== undefined
                      ? 'batch:locationRecorded'
                      : 'batch:locationNotRecorded',
                  )}
                </p>
              </TimelineItem>
            );
          })}
        </Timeline>
      </section>

      {import.meta.env.DEV && (
        <section className="space-y-3 border-t border-border pt-4">
          <Button className="w-full" onClick={() => void checkIntegrity()}>
            {t('batch:integrityCheck')}
          </Button>
          {integrity && (
            <p
              aria-live="polite"
              className={`border p-3 ${
                integrity === 'passed'
                  ? 'border-success bg-success-bg text-success'
                  : 'border-error bg-error-bg text-error'
              }`}
            >
              {t(
                integrity === 'passed'
                  ? 'batch:integrityPassed'
                  : 'batch:integrityFailed',
              )}
            </p>
          )}
        </section>
      )}

      <Button
        className="w-full"
        onClick={() => navigate('/app')}
        variant="secondary"
      >
        {t('batch:goToBatches')}
      </Button>
    </div>
  );
}
