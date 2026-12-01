import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EvidencePicker } from '../components/EvidencePicker';
import {
  finishPacking,
  getBatchOrThrow,
  getBatchStageRecords,
  getNextIncompleteStage,
  reserveGeneratedCode,
  reserveStickerCode,
  saveStage,
  skipBatchStage,
  STAGE_ORDER,
} from '../lib/batches';
import { generateNextCode } from '../lib/code';
import { db, getCooperativeProfile } from '../lib/db';
import type { PreparedEvidence } from '../lib/evidence';
import type {
  Batch,
  CooperativeProfile,
  SkipReason,
  StageData,
  StageName,
  StageRecord,
} from '../types';

const stageIcons: Record<StageName, string> = {
  source: '🌰',
  drying: '☀️',
  roasting: '🔥',
  kneading_boiling: '🧈',
  packing: '📦',
  collection: '🌰',
  cracking: '🪨',
  grinding: '🪵',
  kneading: '🧈',
};

const skipReasons: Array<[SkipReason, string]> = [
  ['not_available', 'wizard:skipNotAvailable'],
  ['not_applicable', 'wizard:skipNotApplicable'],
  ['unsafe', 'wizard:skipUnsafe'],
  ['other', 'wizard:skipOther'],
];

function isSkipReason(value: string): value is SkipReason {
  return skipReasons.some(([reason]) => reason === value);
}

function value(data: StageData, key: string): string {
  const found = data[key];
  return found === null || found === undefined ? '' : String(found);
}

function numberField(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}

function positiveFinite(value: string): boolean {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function stageRecord(
  records: StageRecord[],
  stage: StageName,
): StageRecord | undefined {
  return records.find((record) => record.stage === stage);
}

function stageIsValid(stage: StageName, data: StageData): boolean {
  switch (stage) {
    case 'source':
      return Boolean(
        value(data, 'area').trim() &&
        numberField(value(data, 'quantity')) !== null &&
        positiveFinite(value(data, 'quantity')) &&
        value(data, 'collectionDate'),
      );
    case 'drying':
      return Boolean(value(data, 'dryingStart'));
    case 'roasting':
      return positiveFinite(value(data, 'roastingDuration'));
    case 'kneading_boiling':
      return true;
    case 'packing':
      return (
        positiveFinite(value(data, 'netWeightKg')) &&
        Number.isFinite(Number(value(data, 'containerCount'))) &&
        Number(value(data, 'containerCount')) > 0 &&
        Number.isInteger(Number(value(data, 'containerCount'))) &&
        Boolean(value(data, 'containerType')) &&
        ['A', 'B', 'C', 'unsure'].includes(value(data, 'grade')) &&
        value(data, 'memberCount').trim() !== '' &&
        Number.isInteger(Number(value(data, 'memberCount'))) &&
        Number(value(data, 'memberCount')) >= 0
      );
    default:
      return false;
  }
}

function getErrorMessage(error: unknown, t: (key: string) => string): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return t('errors:capture.storageFull');
  }
  if (error instanceof Error && error.message === 'duplicate_code') {
    return t('wizard:duplicateCode');
  }
  if (
    error instanceof Error &&
    (error.message === 'invalid_checksum' || error.message === 'invalid_format')
  ) {
    return t('wizard:invalidCode');
  }
  return t('wizard:stageError');
}

export function BatchWizardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [profile, setProfile] = useState<CooperativeProfile | null>(null);
  const [records, setRecords] = useState<StageRecord[]>([]);
  const [evidenceByStage, setEvidenceByStage] = useState<
    Partial<Record<StageName, PreparedEvidence[]>>
  >({});
  const previewUrls = useRef(new Set<string>());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [data, setData] = useState<StageData>({});
  const [stickerInput, setStickerInput] = useState('');
  const [skipReason, setSkipReason] = useState<SkipReason | ''>('');
  const [error, setError] = useState('');
  const [locationUnavailable, setLocationUnavailable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const currentStage = STAGE_ORDER[currentIndex] ?? 'source';
  const storedStageRecord = stageRecord(records, currentStage);
  const stageEvidence = evidenceByStage[currentStage] ?? [];
  const isPacking = currentStage === 'packing';
  const expectsPhoto =
    currentStage === 'drying' ||
    currentStage === 'roasting' ||
    currentStage === 'kneading_boiling' ||
    isPacking;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [loadedBatch, loadedProfile] = await Promise.all([
          getBatchOrThrow(id ?? ''),
          getCooperativeProfile(),
        ]);
        if (!loadedProfile) {
          navigate('/app', { replace: true });
          return;
        }
        const loadedRecords = await getBatchStageRecords(loadedBatch.id);
        const media = await db.mediaBlobs
          .where('batchId')
          .equals(loadedBatch.id)
          .toArray();
        if (!active) {
          return;
        }
        if (loadedBatch.status === 'packed') {
          navigate(`/app/batch/${loadedBatch.id}/view`, { replace: true });
          return;
        }
        setBatch(loadedBatch);
        setProfile(loadedProfile);
        setRecords(loadedRecords);
        setCurrentIndex(
          STAGE_ORDER.indexOf(await getNextIncompleteStage(loadedBatch.id)),
        );
        setEvidenceByStage(
          media.reduce<Partial<Record<StageName, PreparedEvidence[]>>>(
            (result, item) => {
              const stage = loadedRecords.find(
                (record) => record.id === item.stageRecordId,
              )?.stage;
              if (!stage) {
                return result;
              }
              const entry: PreparedEvidence = {
                blob: item.blob,
                mediaType: item.mediaType,
                previewUrl: URL.createObjectURL(item.blob),
              };
              previewUrls.current.add(entry.previewUrl);
              result[stage] = [...(result[stage] ?? []), entry];
              return result;
            },
            {},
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
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    [previewUrls],
  );

  useEffect(() => {
    const saved = stageRecord(records, currentStage);
    setData(saved?.data ?? {});
    setSkipReason(saved?.skipReason ?? '');
    setError('');
    setLocationUnavailable(false);
  }, [currentStage, records]);

  const completedCount = useMemo(
    () =>
      STAGE_ORDER.filter((stage) =>
        records.some((record) => record.stage === stage),
      ).length,
    [records],
  );

  function update(key: string, value: string | number | null) {
    setData((current) => ({
      ...current,
      [key]: typeof value === 'string' ? value.normalize('NFC') : value,
    }));
  }

  async function completeStage() {
    setError('');
    if (!stageIsValid(currentStage, data)) {
      setError(t('wizard:validation'));
      return;
    }
    if (
      expectsPhoto &&
      !stageEvidence.some((item) => item.mediaType === 'photo')
    ) {
      setError(t('wizard:validation'));
      return;
    }
    if (isPacking && !batch?.code) {
      setError(t('wizard:codeRequired'));
      return;
    }

    try {
      await saveStage(batch!, currentStage, data, stageEvidence, () =>
        setLocationUnavailable(true),
      );
      const updatedRecords = await getBatchStageRecords(batch!.id);
      setRecords(updatedRecords);
      if (isPacking) {
        const packed = await finishPacking(batch!.id, data);
        navigate(`/app/batch/${packed.id}/view`, { replace: true });
        return;
      }
      const next = await getNextIncompleteStage(batch!.id);
      setCurrentIndex(STAGE_ORDER.indexOf(next));
    } catch (reason) {
      setError(getErrorMessage(reason, t));
    }
  }

  async function skipStage() {
    if (!batch || currentStage === 'packing' || !skipReason) {
      return;
    }
    setError('');
    try {
      await skipBatchStage(batch, currentStage, skipReason);
      (evidenceByStage[currentStage] ?? []).forEach((item) =>
        URL.revokeObjectURL(item.previewUrl),
      );
      setEvidenceByStage((current) => ({ ...current, [currentStage]: [] }));
      const updatedRecords = await getBatchStageRecords(batch.id);
      setRecords(updatedRecords);
      const next = await getNextIncompleteStage(batch.id);
      setCurrentIndex(STAGE_ORDER.indexOf(next));
    } catch (reason) {
      setError(getErrorMessage(reason, t));
    }
  }

  async function chooseGeneratedCode() {
    if (!batch || !profile) {
      return;
    }
    setError('');
    try {
      const code = await reserveGeneratedCode(
        batch.id,
        profile,
        generateNextCode,
      );
      setBatch({ ...batch, code });
    } catch {
      setError(t('wizard:stageError'));
    }
  }

  async function chooseStickerCode() {
    if (!batch) {
      return;
    }
    setError('');
    try {
      const code = await reserveStickerCode(batch.id, stickerInput);
      setBatch({ ...batch, code });
      setStickerInput('');
    } catch (reason) {
      setError(getErrorMessage(reason, t));
    }
  }

  function goBack() {
    setCurrentIndex((index) => Math.max(0, index - 1));
  }

  if (!loaded || !batch) {
    return <p aria-live="polite">{t('wizard:title')}</p>;
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-earth-700">
              {t('wizard:step', {
                current: currentIndex + 1,
                total: STAGE_ORDER.length,
              })}
            </p>
            <h1 className="text-3xl font-extrabold">
              {t(`wizard:${currentStage}`)}
            </h1>
          </div>
          <span aria-hidden="true" className="text-5xl">
            {stageIcons[currentStage]}
          </span>
        </div>

        <ol aria-label={t('wizard:title')} className="grid grid-cols-5 gap-2">
          {STAGE_ORDER.map((stage, index) => {
            const isAvailable =
              index === currentIndex ||
              records.some((record) => record.stage === stage);
            return (
              <li key={stage}>
                <button
                  aria-current={index === currentIndex ? 'step' : undefined}
                  aria-label={t('wizard:step', {
                    current: index + 1,
                    total: STAGE_ORDER.length,
                  })}
                  className={`min-h-touch w-full rounded-lg font-bold ${
                    index <= completedCount
                      ? 'bg-earth-700 text-white'
                      : 'bg-earth-100 text-earth-900'
                  }`}
                  disabled={!isAvailable}
                  onClick={() => setCurrentIndex(index)}
                  type="button"
                >
                  {index + 1}
                </button>
              </li>
            );
          })}
        </ol>

        <p className="text-body-lg">{t(`wizard:${currentStage}Instruction`)}</p>

        {storedStageRecord?.skipped && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-950">
            {t('batch:skipped')}
          </p>
        )}

        <div className="space-y-4">
          {currentStage === 'source' && (
            <>
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:sourceArea')}</span>
                <input
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                  onChange={(event) =>
                    update('area', event.currentTarget.value)
                  }
                  required
                  value={value(data, 'area')}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:quantity')}</span>
                  <input
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                    min="0.1"
                    onChange={(event) =>
                      update('quantity', numberField(event.currentTarget.value))
                    }
                    required
                    step="any"
                    type="number"
                    value={value(data, 'quantity')}
                  />
                </label>
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:unit')}</span>
                  <select
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
                    onChange={(event) =>
                      update('unit', event.currentTarget.value)
                    }
                    value={value(data, 'unit') || 'bags'}
                  >
                    <option value="bags">{t('wizard:bags')}</option>
                    <option value="kg">{t('wizard:kilograms')}</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:collectionDate')}</span>
                <input
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                  onChange={(event) =>
                    update('collectionDate', event.currentTarget.value)
                  }
                  required
                  type="date"
                  value={value(data, 'collectionDate')}
                />
              </label>
            </>
          )}

          {currentStage === 'drying' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:dryingStart')}</span>
                <input
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                  onChange={(event) =>
                    update('dryingStart', event.currentTarget.value)
                  }
                  required
                  type="date"
                  value={value(data, 'dryingStart')}
                />
              </label>
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:dryingEnd')}</span>
                <input
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                  onChange={(event) =>
                    update('dryingEnd', event.currentTarget.value || null)
                  }
                  type="date"
                  value={value(data, 'dryingEnd')}
                />
              </label>
            </div>
          )}

          {currentStage === 'roasting' && (
            <label className="block space-y-2 text-lg font-semibold">
              <span>{t('wizard:roastingDuration')}</span>
              <input
                className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                min="1"
                onChange={(event) =>
                  update(
                    'roastingDuration',
                    numberField(event.currentTarget.value),
                  )
                }
                required
                type="number"
                value={value(data, 'roastingDuration')}
              />
            </label>
          )}

          {isPacking && (
            <div className="space-y-4">
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:netWeight')}</span>
                <input
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                  min="0.01"
                  onChange={(event) =>
                    update(
                      'netWeightKg',
                      numberField(event.currentTarget.value),
                    )
                  }
                  required
                  step="any"
                  type="number"
                  value={value(data, 'netWeightKg')}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:containerCount')}</span>
                  <input
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                    min="1"
                    onChange={(event) =>
                      update(
                        'containerCount',
                        numberField(event.currentTarget.value),
                      )
                    }
                    required
                    type="number"
                    value={value(data, 'containerCount')}
                  />
                </label>
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:containerType')}</span>
                  <select
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
                    onChange={(event) =>
                      update('containerType', event.currentTarget.value)
                    }
                    required
                    value={value(data, 'containerType')}
                  >
                    <option value="">{t('common:regions.choose')}</option>
                    <option value="bucket">{t('wizard:bucket')}</option>
                    <option value="sack">{t('wizard:sack')}</option>
                    <option value="tub">{t('wizard:tub')}</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:grade')}</span>
                  <select
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
                    onChange={(event) =>
                      update('grade', event.currentTarget.value)
                    }
                    required
                    value={value(data, 'grade') || 'unsure'}
                  >
                    <option value="A">{t('wizard:gradeA')}</option>
                    <option value="B">{t('wizard:gradeB')}</option>
                    <option value="C">{t('wizard:gradeC')}</option>
                    <option value="unsure">{t('wizard:gradeUnsure')}</option>
                  </select>
                </label>
                <label className="block space-y-2 text-lg font-semibold">
                  <span>{t('wizard:memberCount')}</span>
                  <input
                    className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4"
                    min="0"
                    onChange={(event) =>
                      update(
                        'memberCount',
                        numberField(event.currentTarget.value),
                      )
                    }
                    required
                    type="number"
                    value={value(data, 'memberCount')}
                  />
                </label>
              </div>
              <section className="space-y-3 rounded-xl bg-earth-100 p-4">
                <h2 className="text-xl font-bold">{t('wizard:codeTitle')}</h2>
                {batch.code ? (
                  <>
                    <p className="break-all text-center text-4xl font-extrabold tracking-wider sm:text-5xl">
                      {batch.code}
                    </p>
                    <p className="text-center text-lg">
                      {t('wizard:writeCode')}
                    </p>
                  </>
                ) : (
                  <div className="space-y-3">
                    <Button
                      className="w-full"
                      onClick={() => void chooseGeneratedCode()}
                      variant="secondary"
                    >
                      {t('wizard:generateCode')}
                    </Button>
                    <label className="block space-y-2 text-lg font-semibold">
                      <span>{t('wizard:enterStickerCode')}</span>
                      <input
                        autoCapitalize="characters"
                        className="min-h-touch w-full rounded-xl border-2 border-earth-300 px-4 uppercase"
                        onChange={(event) =>
                          setStickerInput(event.currentTarget.value.normalize('NFC'))
                        }
                        value={stickerInput}
                      />
                    </label>
                    <Button
                      className="w-full"
                      onClick={() => void chooseStickerCode()}
                      variant="secondary"
                    >
                      {t('wizard:useStickerCode')}
                    </Button>
                  </div>
                )}
              </section>
            </div>
          )}

          <EvidencePicker
            key={`${batch.id}-${currentStage}`}
            allowVideo={
              currentStage === 'roasting' || currentStage === 'kneading_boiling'
            }
            evidence={stageEvidence}
            onEvidenceChange={(items) => {
              items.forEach((item) => previewUrls.current.add(item.previewUrl));
              setEvidenceByStage((current) => ({
                ...current,
                [currentStage]: items,
              }));
            }}
          />
        </div>

        {locationUnavailable && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-950">
            {t('wizard:locationUnavailable')}
          </p>
        )}
        {error && (
          <p
            aria-live="polite"
            className="rounded-lg bg-red-50 p-3 text-red-900"
          >
            {error}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {currentIndex > 0 && (
            <Button className="w-full" onClick={goBack} variant="secondary">
              {t('wizard:back')}
            </Button>
          )}
          <Button
            className="w-full"
            disabled={isPacking && !batch.code}
            onClick={() => void completeStage()}
          >
            {t(isPacking ? 'wizard.finish' : 'wizard.continue')}
          </Button>
        </div>

        {!isPacking && (
          <details className="rounded-xl border border-earth-200 p-4">
            <summary className="min-h-touch cursor-pointer py-3 text-lg font-semibold">
              {t('wizard:skip')}
            </summary>
            <div className="mt-3 space-y-3">
              <label className="block space-y-2 text-lg font-semibold">
                <span>{t('wizard:skipReason')}</span>
                <select
                  className="min-h-touch w-full rounded-xl border-2 border-earth-300 bg-white px-4"
                  onChange={(event) =>
                    setSkipReason(
                      isSkipReason(event.currentTarget.value)
                        ? event.currentTarget.value
                        : '',
                    )
                  }
                  value={skipReason}
                >
                  <option value="">{t('wizard:skipChoose')}</option>
                  {skipReasons.map(([reason, key]) => (
                    <option key={reason} value={reason}>
                      {t(key)}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                className="w-full"
                disabled={!skipReason}
                onClick={() => void skipStage()}
                variant="secondary"
              >
                {t('wizard:skip')}
              </Button>
            </div>
          </details>
        )}
      </Card>
    </div>
  );
}
