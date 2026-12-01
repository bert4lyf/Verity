import { useCallback, useState, type FormEvent } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  SummaryList,
  Timeline,
  TimelineItem,
} from '../components/DesignSystem';
import { TrustLabel } from '../components/TrustLabel';
import { normalizeCode, validateCode } from '../lib/code';
import {
  demoMode,
  gradeLabels,
  loadPassport,
  type PublicBatch,
} from '../market/catalog';
import { useCatalog } from '../market/useCatalog';

const stages = [
  'source',
  'drying',
  'roasting',
  'kneading_boiling',
  'packing',
] as const;

function SampleForm({ batch }: { batch: PublicBatch }) {
  const { t } = useTranslation();
  const [submitted, setSubmitted] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  if (!demoMode)
    return (
      <p className="text-muted">{t('common:passport.enquiryUnavailable')}</p>
    );

  return (
    <form className="space-y-3" onSubmit={submit}>
      <p className="text-sm text-muted">{t('common:passport.demoEnquiry')}</p>
      <label className="grid gap-1 text-sm font-semibold">
        {t('common:passport.requestWeight')}
        <input
          className="form-control"
          disabled={submitted}
          type="number"
          required
          min="0.01"
          max={batch.weight_kg}
          step="any"
        />
      </label>
      <button
        className="min-h-touch w-full rounded bg-primary px-3 font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
        disabled={submitted}
        type="submit"
      >
        {t('common:passport.previewEnquiry')}
      </button>
      {submitted && (
        <p role="status" className="rounded bg-success-bg p-3 text-success">
          {t('common:passport.demoReceipt', { code: batch.code })}
        </p>
      )}
    </form>
  );
}

export function PassportPage() {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const code = normalizeCode(params.code ?? '');
  const load = useCallback(
    () =>
      validateCode(code).valid ? loadPassport(code) : Promise.resolve(null),
    [code],
  );
  const { data: batch, failed, retry } = useCatalog(load);
  const number = new Intl.NumberFormat(i18n.resolvedLanguage);
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

  return (
    <div className="space-y-5">
      <Link
        className="inline-flex min-h-touch items-center gap-2 font-semibold text-primary hover:underline"
        to="/market"
      >
        <ArrowLeft aria-hidden="true" size={18} />
        {t('common:passport.back')}
      </Link>
      {demoMode && (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
          {t('common:market.demo')}
        </p>
      )}
      <header className="rounded-2xl bg-primary px-5 py-7 text-white sm:px-8">
        <p className="mb-1 font-semibold">{t('common:passport.title')}</p>
        <h1 className="break-all font-mono text-3xl font-bold sm:text-5xl">
          {code || t('common:passport.unknownCode')}
        </h1>
      </header>
      {failed ? (
        <div role="alert">
          <p>{t('common:passport.failed')}</p>
          <button
            className="min-h-touch min-w-12 font-semibold text-primary"
            onClick={retry}
            type="button"
          >
            {t('common:market.retry')}
          </button>
        </div>
      ) : batch === undefined ? (
        <p role="status">{t('common:passport.loading')}</p>
      ) : batch === null ? (
        <p className="rounded-lg border border-border bg-surface p-5">
          {t('common:passport.missing')}
        </p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-5">
            <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
              <h2 className="text-heading-md">
                {t('common:passport.summary')}
              </h2>
              <SummaryList
                items={[
                  { label: t('common:passport.region'), value: batch.region },
                  {
                    label: t('common:passport.grade'),
                    value: t(gradeLabels[batch.grade]),
                  },
                  {
                    label: t('common:passport.weight'),
                    value: t('common:market.kg', {
                      amount: number.format(batch.weight_kg),
                    }),
                  },
                ]}
              />
              <TrustLabel level={batch.trust_level} />
              <p className="text-sm text-muted">
                {t('common:passport.trustExplanation')}
              </p>
            </section>
            <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
              <h2 className="text-heading-md">
                {t('common:passport.journey')}
              </h2>
              <Timeline>
                {stages.map((stage) => {
                  const records = batch.stage_records.filter(
                    (record) =>
                      record.stage === stage && record.media_type !== 'none',
                  );
                  return (
                    <TimelineItem className="space-y-1" key={stage}>
                      <h3 className="text-heading-sm">
                        {t(`wizard:${stage}`)}
                      </h3>
                      {records.length ? (
                        <ul className="text-muted">
                          {records.map((record, index) => (
                            <li key={index}>
                              {t(
                                demoMode
                                  ? 'common:passport.sampleRecord'
                                  : 'common:passport.processorRecord',
                                {
                                  date: date.format(
                                    new Date(record.captured_at),
                                  ),
                                },
                              )}
                              {demoMode && record.illustration && (
                                <figure className="mt-3 max-w-lg overflow-hidden rounded-lg border border-border">
                                  <img
                                    alt={t(
                                      `common:passport.sampleImages.${record.illustration.file}`,
                                    )}
                                    className="aspect-[4/3] w-full object-cover"
                                    height={360}
                                    loading="lazy"
                                    src={`${import.meta.env.BASE_URL}demo/shea/${record.illustration.file}.webp`}
                                    width={480}
                                  />
                                  <figcaption className="space-y-1 border-t border-border bg-page p-3 text-sm">
                                    <p>
                                      {t(
                                        `common:passport.sampleNotes.${record.illustration.key}`,
                                        {
                                          containers:
                                            record.illustration.containers,
                                          weight: number.format(
                                            batch.weight_kg,
                                          ),
                                        },
                                      )}
                                    </p>
                                    <p className="text-xs font-semibold">
                                      {t('common:passport.sampleImageLabel')}
                                    </p>
                                  </figcaption>
                                </figure>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-muted">
                          {t('common:passport.noEvidence')}
                        </p>
                      )}
                    </TimelineItem>
                  );
                })}
              </Timeline>
            </section>
            <section className="space-y-2 rounded-xl border border-border bg-surface p-5">
              <h2 className="text-heading-md">
                {t('common:passport.documents')}
              </h2>
              {batch.document_types.length ? (
                <>
                  <p className="text-muted">
                    {t('common:passport.documentNote')}
                  </p>
                  <ul className="space-y-2">
                    {batch.document_types.map((type) => (
                      <li className="flex items-center gap-2" key={type}>
                        <FileText aria-hidden="true" size={18} />
                        {type === 'demo_lab_report' && demoMode
                          ? t('common:passport.demoLabReport')
                          : type}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-muted">{t('common:passport.noDocuments')}</p>
              )}
            </section>
          </div>
          <aside className="space-y-3 rounded-xl border border-border bg-surface p-5">
            <h2 className="text-heading-md">{t('common:passport.enquiry')}</h2>
            <SampleForm batch={batch} key={batch.code} />
          </aside>
        </div>
      )}
    </div>
  );
}
