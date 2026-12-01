import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { StatusPill } from '../components/StatusPill';

export function ProcessorPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  );

  useEffect(() => {
    const updateStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);

    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">{t('processor.title')}</h1>
        <StatusPill status={isOnline ? 'online' : 'offline'} />
      </div>
      <Card className="space-y-3">
        <p className="text-body-lg">{t('processor.description')}</p>
        <p className="text-base text-earth-700">{t('processor.offlineHelp')}</p>
        <Button
          className="mt-2"
          onClick={() => navigate('/')}
          variant="secondary"
        >
          {t('navigation.home')}
        </Button>
      </Card>
    </div>
  );
}
