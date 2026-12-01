import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

export function MarketPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Card className="space-y-4">
      <h1 className="text-3xl font-extrabold">{t('common:market.title')}</h1>
      <p className="text-body-lg">{t('common:market.description')}</p>
      <Button onClick={() => navigate('/')} variant="secondary">
        {t('common:navigation.home')}
      </Button>
    </Card>
  );
}
