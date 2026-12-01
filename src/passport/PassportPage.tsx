import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import {
  DataTable,
  PageHeader,
  SummaryList,
  Timeline,
  TimelineItem,
} from '../components/DesignSystem';

const stages = [
  'source',
  'drying',
  'roasting',
  'kneading_boiling',
  'packing',
] as const;

export function PassportPage() {
  const { t } = useTranslation();
  const { code } = useParams();
  const batchCode = code ?? t('common:passport.unknownCode');

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="break-all font-mono text-[32px] font-bold leading-tight tracking-[0.08em] sm:text-[40px] sm:tracking-[0.12em] [font-variant-numeric:tabular-nums]">
            {batchCode}
          </span>
        }
        description={t('common:passport.title')}
      />
      <div className="max-w-reading space-y-2 border-b border-border pb-5">
        <p className="font-semibold">{t('common:passport.trustUnavailable')}</p>
        <p className="text-muted">{t('common:passport.trustExplanation')}</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-2">
            <h2 className="text-heading-md">{t('common:passport.summary')}</h2>
            <SummaryList
              items={[
                {
                  label: t('common:passport.region'),
                  value: t('common:passport.notAvailable'),
                },
                {
                  label: t('common:passport.grade'),
                  value: t('common:passport.notAvailable'),
                },
                {
                  label: t('common:passport.weight'),
                  value: t('common:passport.notAvailable'),
                },
              ]}
            />
          </section>
          <section className="space-y-2">
            <h2 className="text-heading-md">{t('common:passport.journey')}</h2>
            <Timeline>
              {stages.map((stage) => (
                <TimelineItem className="space-y-1" key={stage}>
                  <h3 className="text-heading-sm">{t(`wizard:${stage}`)}</h3>
                  <p className="text-muted">
                    {t('common:passport.noEvidence')}
                  </p>
                </TimelineItem>
              ))}
            </Timeline>
          </section>
          <section className="space-y-2">
            <h2 className="text-heading-md">
              {t('common:passport.documents')}
            </h2>
            <DataTable
              emptyMessage={t('common:passport.noDocuments')}
              headers={[
                t('common:passport.documentType'),
                t('common:passport.issuedBy'),
                t('common:passport.date'),
              ]}
              rows={[]}
            />
          </section>
        </div>
        <aside className="h-fit border border-border bg-surface p-4">
          <h2 className="text-heading-md">{t('common:passport.enquiry')}</h2>
          <p className="mt-2 text-muted">
            {t('common:passport.enquiryDescription')}
          </p>
        </aside>
      </div>
    </div>
  );
}
