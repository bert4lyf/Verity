import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { PageHeader } from '../components/DesignSystem';

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="max-w-reading">
      <PageHeader
        title={t('common:app.name')}
        description={t('common:home.purpose')}
      />
      <section className="border-b border-border py-5">
        <h2 className="text-heading-md text-ink">
          {t('common:home.forProcessors')}
        </h2>
        <p className="mt-2 text-muted">
          {t('common:home.processorDescription')}
        </p>
        <Button
          className="mt-4 w-full sm:w-auto"
          onClick={() => navigate('/app')}
        >
          {t('common:home.openProcessor')}
        </Button>
      </section>
      <section className="py-5">
        <h2 className="text-heading-md text-ink">
          {t('common:home.forBuyers')}
        </h2>
        <p className="mt-2 text-muted">{t('common:home.buyerDescription')}</p>
        <Button
          className="mt-4 w-full sm:w-auto"
          onClick={() => navigate('/market')}
          variant="secondary"
        >
          {t('common:home.openBuyer')}
        </Button>
      </section>
    </div>
  );
}
