import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

export function PassportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { code } = useParams();
  const batchCode = code ?? t('common:passport.unknownCode');

  return (
    <Card className="space-y-4">
      <h1 className="text-3xl font-extrabold">{t('common:passport.title')}</h1>
      <p className="text-body-lg">{t('common:passport.description')}</p>
      <p className="rounded-xl bg-earth-100 p-4 text-xl font-bold">
        {t('common:passport.code', { code: batchCode })}
      </p>
      <Button onClick={() => navigate('/')} variant="secondary">
        {t('common:navigation.home')}
      </Button>
    </Card>
  );
}
