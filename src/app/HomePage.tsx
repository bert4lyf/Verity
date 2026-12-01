import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BigIconButton } from '../components/BigIconButton';
import { Card } from '../components/Card';

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="space-y-8">
      <Card className="space-y-4 border-0 bg-earth-100 text-center shadow-none sm:p-10">
        <p className="text-lg font-semibold uppercase tracking-wide text-earth-700">
          {t('common:home.welcome')}
        </p>
        <h1 className="text-heading-lg font-extrabold text-earth-900 sm:text-heading-xl">
          {t('common:home.title')}
        </h1>
        <p className="mx-auto max-w-2xl text-body-lg">
          {t('common:home.description')}
        </p>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <BigIconButton
          hint={t('common:home.processorHint')}
          icon="🌰"
          label={t('common:home.processor')}
          onClick={() => navigate('/app')}
        />
        <BigIconButton
          hint={t('common:home.buyerHint')}
          icon="🧈"
          label={t('common:home.buyer')}
          onClick={() => navigate('/market')}
        />
      </div>
    </div>
  );
}
