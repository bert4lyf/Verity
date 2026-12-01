import { useTranslation } from 'react-i18next';
import type { SyncStatus } from '../types';

export type StatusPillStatus = SyncStatus | 'online' | 'offline';

interface StatusPillProps {
  status: StatusPillStatus;
}

const statusLabels: Record<StatusPillStatus, string> = {
  online: 'common:status.online',
  offline: 'common:status.offline',
  pending: 'common:status.pending',
  syncing: 'common:status.syncing',
  synced: 'common:status.synced',
  failed: 'common:status.failed',
};

const statusColors: Record<StatusPillStatus, string> = {
  online: 'bg-green-100 text-green-900',
  offline: 'bg-amber-100 text-amber-900',
  pending: 'bg-amber-100 text-amber-900',
  syncing: 'bg-blue-100 text-blue-900',
  synced: 'bg-green-100 text-green-900',
  failed: 'bg-red-100 text-red-900',
};

export function StatusPill({ status }: StatusPillProps) {
  const { t } = useTranslation();

  return (
    <span
      aria-live="polite"
      className={`inline-flex min-h-12 items-center rounded-full px-4 py-2 font-semibold ${statusColors[status]}`}
    >
      {t(statusLabels[status])}
    </span>
  );
}
