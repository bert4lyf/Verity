import type { ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, FileText, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { gradeLabels, type PublicBatch } from '../market/catalog';

function ProcessPhoto({
  workspace,
  tile,
  label,
}: {
  workspace: string;
  tile: number;
  label: string;
}) {
  return (
    <div className="relative aspect-square overflow-hidden bg-page">
      <img
        alt={label}
        className="absolute h-[200%] w-[300%] max-w-none"
        height={720}
        loading={tile === 5 ? 'eager' : 'lazy'}
        src={`${import.meta.env.BASE_URL}demo/shea/${workspace}.webp`}
        style={{
          left: `${-(tile % 3) * 100}%`,
          top: `${-Math.floor(tile / 3) * 100}%`,
        }}
        width={1080}
      />
    </div>
  );
}

export function PassportShowcase({
  batch,
  enquiry,
}: {
  batch: PublicBatch;
  enquiry: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const workspace = batch.stage_records[0]?.illustration?.workspace;
  const number = new Intl.NumberFormat(i18n.resolvedLanguage);
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  if (!workspace) return null;

  const facts = [
    [t('common:passport.region'), batch.region],
    [
      t('common:passport.weight'),
      t('common:market.kg', { amount: number.format(batch.weight_kg) }),
    ],
    [t('common:passport.grade'), t(gradeLabels[batch.grade])],
  ];

  return (
    <article className="space-y-8">
      <Link
        className="inline-flex min-h-touch items-center gap-2 font-semibold text-primary hover:underline"
        to="/market"
      >
        <ArrowLeft aria-hidden="true" size={18} />
        {t('common:passport.back')}
      </Link>
      <section className="grid overflow-hidden rounded-2xl bg-primary text-white md:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-10">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <MapPin aria-hidden="true" size={17} />
            {batch.region} · {t('common:passport.sampleBatch')}
          </p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t('common:passport.cooperativeNames.' + workspace)}
          </h1>
          <p className="font-mono font-semibold">{batch.code}</p>
          <p className="max-w-reading">
            {t('common:passport.cooperativeIntro')}
          </p>
          <a
            className="inline-flex min-h-touch items-center gap-2 rounded bg-surface px-4 font-semibold text-primary"
            href="#process"
          >
            {t('common:passport.exploreProcess')}{' '}
            <ArrowUpRight aria-hidden="true" size={18} />
          </a>
          <a
            className="inline-flex min-h-touch items-center font-semibold text-white underline underline-offset-4"
            href="#protected-payment"
          >
            {t('common:escrow.demoLink')}
          </a>
        </div>
        <figure className="relative">
          <ProcessPhoto
            workspace={workspace}
            tile={5}
            label={t('common:passport.sampleImages.workspace')}
          />
          <figcaption className="absolute bottom-3 left-3 rounded bg-surface px-2 py-1 text-xs font-semibold text-ink">
            {t('common:passport.sampleImageLabel')}
          </figcaption>
        </figure>
      </section>

      <dl className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div className="bg-surface px-5 py-4" key={label}>
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd className="mt-1 text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="process" className="space-y-4">
        <h2 className="scroll-mt-6 text-2xl font-bold sm:text-3xl" id="process">
          {t('common:passport.processTitle')}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {batch.stage_records.map((record) => {
            const illustration = record.illustration;
            if (!illustration) return null;

            return (
              <li
                className="overflow-hidden rounded-xl border border-border bg-surface"
                key={record.stage}
              >
                <ProcessPhoto
                  workspace={workspace}
                  tile={illustration.tile}
                  label={t('common:passport.sampleImages.' + illustration.key)}
                />
                <div className="space-y-2 p-4">
                  <p className="text-sm font-semibold text-primary">
                    {date.format(new Date(record.captured_at))}
                  </p>
                  <h3 className="text-heading-sm">
                    {t(`wizard:${record.stage}`)}
                  </h3>
                  <p className="text-muted">
                    {t(
                      `common:passport.processNotes.${workspace}.${illustration.key}`,
                      {
                        containers: illustration.containers,
                        weight: number.format(batch.weight_kg),
                      },
                    )}
                  </p>
                  <p className="text-xs font-semibold text-muted">
                    {t('common:passport.sampleImageLabel')}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <h2 className="text-heading-md">{t('common:passport.documents')}</h2>
          {batch.document_types.includes('demo_lab_report') ? (
            <p className="flex items-center gap-2 text-muted">
              <FileText aria-hidden="true" size={19} />
              {t('common:passport.demoLabReport')}
            </p>
          ) : (
            <p className="text-muted">{t('common:passport.noDocuments')}</p>
          )}
        </section>
        <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <h2 className="text-heading-md">{t('common:passport.enquiry')}</h2>
          {enquiry}
        </section>
      </div>
    </article>
  );
}
