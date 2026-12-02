import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import {
  ActionBar,
  ErrorSummary,
  Notice,
  PageHeader,
  StageList,
} from '../components/DesignSystem';
import { EvidencePicker } from '../components/EvidencePicker';
import {
  DateField,
  FormField,
  NumberField,
  Select,
  TextField,
} from '../components/FormField';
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
  const found =
    data[key] ?? (key === 'collectorPhone' ? data.collectorNumber : undefined);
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

function invalidStageFields(stage: StageName, data: StageData): string[] {
  switch (stage) {
    case 'source':
      return [
        !value(data, 'area').trim() ? 'area' : '',
        !positiveFinite(value(data, 'quantity')) ? 'quantity' : '',
        !value(data, 'collectionDate') ? 'collectionDate' : '',
        !value(data, 'collectorName').trim() ? 'collectorName' : '',
        !value(data, 'collectorPhone').trim() ? 'collectorPhone' : '',
      ].filter(Boolean);
    case 'drying':
      return value(data, 'dryingStart') ? [] : ['dryingStart'];
    case 'roasting':
      return positiveFinite(value(data, 'roastingDuration'))
        ? []
        : ['roastingDuration'];
    case 'kneading_boiling':
      return [];
    case 'packing':
      return [
        !positiveFinite(value(data, 'netWeightKg')) ? 'netWeightKg' : '',
        !Number.isFinite(Number(value(data, 'containerCount'))) ||
        Number(value(data, 'containerCount')) <= 0 ||
        !Number.isInteger(Number(value(data, 'containerCount')))
          ? 'containerCount'
          : '',
        !value(data, 'containerType') ? 'containerType' : '',
        !['A', 'B', 'C', 'unsure'].includes(value(data, 'grade'))
          ? 'grade'
          : '',
        value(data, 'memberCount').trim() === '' ||
        !Number.isInteger(Number(value(data, 'memberCount'))) ||
        Number(value(data, 'memberCount')) < 0
          ? 'memberCount'
          : '',
      ].filter(Boolean);
    default:
      return ['stage'];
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
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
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
        const sourceRecord = stageRecord(loadedRecords, 'source');
        let batchForScreen = loadedBatch;
        if (sourceRecord && !sourceRecord.skipped && !loadedBatch.code) {
          const code = await reserveGeneratedCode(
            loadedBatch.id,
            loadedProfile,
            generateNextCode,
          );
          batchForScreen = { ...loadedBatch, code };
        }
        if (!active) {
          return;
        }
        setBatch(batchForScreen);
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
    setInvalidFields([]);
    setLocationUnavailable(false);
  }, [currentStage, records]);

  const completedStages = useMemo(
    () =>
      STAGE_ORDER.filter((stage) =>
        records.some((record) => record.stage === stage),
      ),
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
    setInvalidFields([]);
    const invalid = invalidStageFields(currentStage, data);
    if (invalid.length) {
      setInvalidFields(invalid);
      setError(t('wizard:validation'));
      return;
    }
    if (
      expectsPhoto &&
      !stageEvidence.some((item) => item.mediaType === 'photo')
    ) {
      setInvalidFields(['evidence']);
      setError(t('wizard:validation'));
      return;
    }
    if (isPacking && !batch?.code) {
      setInvalidFields(['code']);
      setError(t('wizard:codeRequired'));
      return;
    }

    try {
      await saveStage(batch!, currentStage, data, stageEvidence, () =>
        setLocationUnavailable(true),
      );
      if (currentStage === 'source' && !batch!.code) {
        if (!profile) {
          throw new Error('cooperative_profile_missing');
        }
        const code = await reserveGeneratedCode(
          batch!.id,
          profile,
          generateNextCode,
        );
        setBatch((current) => (current ? { ...current, code } : current));
      }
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
      <StageList
        completed={completedStages}
        current={currentStage}
        onSelect={(stage) => setCurrentIndex(STAGE_ORDER.indexOf(stage))}
        stages={STAGE_ORDER}
      />
      <PageHeader
        title={t(`wizard:${currentStage}`)}
        description={t(`wizard:${currentStage}Instruction`)}
      />
      {batch.code && currentStage !== 'packing' && (
        <Notice kind="info">
          <p className="font-semibold">{t('wizard:codeTitle')}</p>
          <p className="break-all font-mono text-xl font-bold">{batch.code}</p>
          <p>{t('wizard:writeCode')}</p>
        </Notice>
      )}
      <p className="text-base text-muted">
        {t('wizard:step', {
          current: currentIndex + 1,
          total: STAGE_ORDER.length,
        })}
      </p>
      {error && <ErrorSummary>{error}</ErrorSummary>}

      {storedStageRecord?.skipped && (
        <Notice kind="warning">{t('batch:skipped')}</Notice>
      )}

      <div className="space-y-4">
        {currentStage === 'source' && (
          <>
            <FormField
              error={
                invalidFields.includes('area')
                  ? t('wizard:fieldRequired')
                  : undefined
              }
              hint={t('wizard:sourceAreaHint')}
              label={t('wizard:sourceArea')}
            >
              <TextField
                onChange={(event) => update('area', event.currentTarget.value)}
                required
                value={value(data, 'area')}
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                error={
                  invalidFields.includes('quantity')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                hint={t('wizard:quantityHint')}
                label={t('wizard:quantity')}
              >
                <NumberField
                  min="0.1"
                  onChange={(event) =>
                    update('quantity', numberField(event.currentTarget.value))
                  }
                  required
                  step="any"
                  value={value(data, 'quantity')}
                />
              </FormField>
              <FormField label={t('wizard:unit')}>
                <Select
                  onChange={(event) =>
                    update('unit', event.currentTarget.value)
                  }
                  value={value(data, 'unit') || 'bags'}
                >
                  <option value="bags">{t('wizard:bags')}</option>
                  <option value="kg">{t('wizard:kilograms')}</option>
                </Select>
              </FormField>
            </div>
            <FormField
              error={
                invalidFields.includes('collectionDate')
                  ? t('wizard:fieldRequired')
                  : undefined
              }
              hint={t('wizard:collectionDateHint')}
              label={t('wizard:collectionDate')}
            >
              <DateField
                onChange={(event) =>
                  update('collectionDate', event.currentTarget.value)
                }
                required
                value={value(data, 'collectionDate')}
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                error={
                  invalidFields.includes('collectorName')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                label={t('wizard:collectorName')}
              >
                <TextField
                  autoComplete="name"
                  onChange={(event) =>
                    update('collectorName', event.currentTarget.value)
                  }
                  required
                  value={value(data, 'collectorName')}
                />
              </FormField>
              <FormField
                error={
                  invalidFields.includes('collectorPhone')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                label={t('wizard:collectorPhone')}
              >
                <TextField
                  autoComplete="tel"
                  inputMode="tel"
                  onChange={(event) =>
                    update('collectorPhone', event.currentTarget.value)
                  }
                  required
                  type="tel"
                  value={value(data, 'collectorPhone')}
                />
              </FormField>
            </div>
          </>
        )}

        {currentStage === 'drying' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              error={
                invalidFields.includes('dryingStart')
                  ? t('wizard:fieldRequired')
                  : undefined
              }
              hint={t('wizard:dryingStartHint')}
              label={t('wizard:dryingStart')}
            >
              <DateField
                onChange={(event) =>
                  update('dryingStart', event.currentTarget.value)
                }
                required
                value={value(data, 'dryingStart')}
              />
            </FormField>
            <FormField
              hint={t('wizard:dryingEndHint')}
              label={t('wizard:dryingEnd')}
            >
              <DateField
                onChange={(event) =>
                  update('dryingEnd', event.currentTarget.value || null)
                }
                value={value(data, 'dryingEnd')}
              />
            </FormField>
          </div>
        )}

        {currentStage === 'roasting' && (
          <FormField
            error={
              invalidFields.includes('roastingDuration')
                ? t('wizard:fieldRequired')
                : undefined
            }
            hint={t('wizard:roastingDurationHint')}
            label={t('wizard:roastingDuration')}
          >
            <NumberField
              min="1"
              onChange={(event) =>
                update(
                  'roastingDuration',
                  numberField(event.currentTarget.value),
                )
              }
              required
              value={value(data, 'roastingDuration')}
            />
          </FormField>
        )}

        {isPacking && (
          <div className="space-y-4">
            <FormField
              error={
                invalidFields.includes('netWeightKg')
                  ? t('wizard:fieldRequired')
                  : undefined
              }
              hint={t('wizard:netWeightHint')}
              label={t('wizard:netWeight')}
            >
              <NumberField
                min="0.01"
                onChange={(event) =>
                  update('netWeightKg', numberField(event.currentTarget.value))
                }
                required
                step="any"
                value={value(data, 'netWeightKg')}
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                error={
                  invalidFields.includes('containerCount')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                hint={t('wizard:containerCountHint')}
                label={t('wizard:containerCount')}
              >
                <NumberField
                  min="1"
                  onChange={(event) =>
                    update(
                      'containerCount',
                      numberField(event.currentTarget.value),
                    )
                  }
                  required
                  value={value(data, 'containerCount')}
                />
              </FormField>
              <FormField
                error={
                  invalidFields.includes('containerType')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                label={t('wizard:containerType')}
              >
                <Select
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
                </Select>
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                error={
                  invalidFields.includes('grade')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                label={t('wizard:grade')}
              >
                <Select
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
                </Select>
              </FormField>
              <FormField
                error={
                  invalidFields.includes('memberCount')
                    ? t('wizard:fieldRequired')
                    : undefined
                }
                hint={t('wizard:memberCountHint')}
                label={t('wizard:memberCount')}
              >
                <NumberField
                  min="0"
                  onChange={(event) =>
                    update(
                      'memberCount',
                      numberField(event.currentTarget.value),
                    )
                  }
                  required
                  value={value(data, 'memberCount')}
                />
              </FormField>
            </div>
            <section className="space-y-3 border-2 border-strong-border bg-surface p-4">
              <h2 className="text-heading-sm">{t('wizard:codeTitle')}</h2>
              {batch.code ? (
                <>
                  <p className="break-all text-center font-mono text-[32px] font-bold leading-tight tracking-[0.08em] sm:text-[40px] sm:tracking-[0.12em] [font-variant-numeric:tabular-nums]">
                    {batch.code}
                  </p>
                  <p className="text-center">{t('wizard:writeCode')}</p>
                </>
              ) : (
                <div className="space-y-3">
                  {invalidFields.includes('code') && (
                    <p className="text-error">{t('wizard:fieldRequired')}</p>
                  )}
                  <Button
                    className="w-full"
                    onClick={() => void chooseGeneratedCode()}
                    variant="secondary"
                  >
                    {t('wizard:generateCode')}
                  </Button>
                  <FormField
                    hint={t('wizard:stickerCodeHint')}
                    label={t('wizard:enterStickerCode')}
                  >
                    <TextField
                      autoCapitalize="characters"
                      className="uppercase"
                      onChange={(event) =>
                        setStickerInput(
                          event.currentTarget.value.normalize('NFC'),
                        )
                      }
                      value={stickerInput}
                    />
                  </FormField>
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
          fieldError={
            invalidFields.includes('evidence')
              ? t('wizard:fieldRequired')
              : undefined
          }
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
        <Notice kind="warning">{t('wizard:locationUnavailable')}</Notice>
      )}

      {!isPacking && (
        <details className="border border-border bg-surface p-4">
          <summary className="min-h-touch cursor-pointer py-3 font-semibold">
            {t('wizard:skip')}
          </summary>
          <div className="mt-3 space-y-3">
            <FormField label={t('wizard:skipReason')}>
              <Select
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
              </Select>
            </FormField>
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
      <ActionBar>
        <div className="mx-auto flex max-w-[1120px] flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {currentIndex > 0 && (
            <Button
              className="w-full sm:w-auto"
              onClick={goBack}
              variant="secondary"
            >
              {t('wizard:back')}
            </Button>
          )}
          <Button
            className="w-full sm:w-auto"
            disabled={isPacking && !batch.code}
            onClick={() => void completeStage()}
          >
            {t(isPacking ? 'wizard:finish' : 'wizard:continue')}
          </Button>
        </div>
      </ActionBar>
    </div>
  );
}
