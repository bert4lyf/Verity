import { useTranslation } from 'react-i18next';
import { Card } from '../components/Card';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <Card>
      <p className="text-body-lg">{t('errors.notFound')}</p>
    </Card>
  );
}
