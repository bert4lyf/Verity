import { useTranslation } from 'react-i18next';
import { DataTable, PageHeader } from '../components/DesignSystem';
import { FormField, Select } from '../components/FormField';

function FilterFields() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <FormField label={t('common:market.region')}>
        <Select disabled defaultValue="">
          <option value="">{t('common:market.allRegions')}</option>
          <option>{t('common:regions.northern')}</option>
          <option>{t('common:regions.upperEast')}</option>
          <option>{t('common:regions.upperWest')}</option>
          <option>{t('common:regions.savannah')}</option>
          <option>{t('common:regions.northEast')}</option>
        </Select>
      </FormField>
      <FormField label={t('common:market.grade')}>
        <Select disabled defaultValue="">
          <option value="">{t('common:market.allGrades')}</option>
          <option>{t('wizard:gradeA')}</option>
          <option>{t('wizard:gradeB')}</option>
          <option>{t('wizard:gradeC')}</option>
          <option>{t('wizard:gradeUnsure')}</option>
        </Select>
      </FormField>
      <FormField label={t('common:market.trustLevel')}>
        <Select disabled defaultValue="">
          <option value="">{t('common:market.anyTrust')}</option>
          <option>{t('common:trust.selfDeclared')}</option>
          <option>{t('common:trust.evidenceBacked')}</option>
          <option>{t('common:trust.verified')}</option>
        </Select>
      </FormField>
    </div>
  );
}

export function MarketPage() {
  const { t } = useTranslation();
  const headers = [
    t('common:market.code'),
    t('common:market.region'),
    t('common:market.grade'),
    t('common:market.weight'),
    t('common:market.trustLevel'),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('common:market.title')}
        description={t('common:market.description')}
      />
      <details className="border border-border bg-surface p-4 lg:hidden">
        <summary className="min-h-touch cursor-pointer py-3 font-semibold">
          {t('common:market.filters')}
        </summary>
        <div className="pt-3">
          <FilterFields />
        </div>
      </details>
      <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden border-r border-border pr-6 lg:block">
          <h2 className="mb-4 text-heading-sm">{t('common:market.filters')}</h2>
          <FilterFields />
        </aside>
        <section className="min-w-0 space-y-3">
          <h2 className="text-heading-md">{t('common:market.results')}</h2>
          <DataTable
            emptyMessage={t('common:market.noResults')}
            headers={headers}
            rows={[]}
          />
        </section>
      </div>
    </div>
  );
}
