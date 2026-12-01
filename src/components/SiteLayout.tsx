import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { LanguageSwitcher } from './LanguageSwitcher';
import { StatusLabel } from './StatusLabel';
import { getCooperativeProfile } from '../lib/db';
import type { CooperativeProfile } from '../types';

interface SiteLayoutProps {
  children: ReactNode;
}

export function SiteLayout({ children }: SiteLayoutProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const processorArea = pathname.startsWith('/app');
  const [profile, setProfile] = useState<CooperativeProfile | null>(null);
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  );

  useEffect(() => {
    let active = true;
    const loadProfile = () => {
      void getCooperativeProfile()
        .then((stored) => {
          if (active) {
            setProfile(stored ?? null);
          }
        })
        .catch(() => {
          if (active) {
            setProfile(null);
          }
        });
    };
    loadProfile();

    const updateStatus = () => setOnline(navigator.onLine);
    window.addEventListener('cooperative-profile-updated', loadProfile);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    return () => {
      active = false;
      window.removeEventListener('cooperative-profile-updated', loadProfile);
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="border-b border-border bg-surface">
        <div className="registry-container flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
          <Link
            className="max-w-[42%] break-words font-semibold text-ink"
            to="/"
          >
            {processorArea && profile ? profile.name : t('common:app.name')}
          </Link>
          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-4 gap-y-1">
            {processorArea && (
              <StatusLabel status={online ? 'online' : 'offline'} />
            )}
            <LanguageSwitcher />
          </div>
        </div>
      </header>
      <main
        className={`registry-container py-6 sm:py-8 ${
          processorArea ? 'processor-type pb-28' : 'buyer-type'
        }`}
      >
        {children}
      </main>
    </div>
  );
}
