import {
  AlertTriangle,
  Check,
  Clock3,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SyncStatus } from '../types';

export type StatusLabelStatus = SyncStatus | 'online' | 'offline';

interface StatusLabelProps {
  status: StatusLabelStatus;
}

const statusLabels: Record<StatusLabelStatus, string> = {
  online: 'common:status.online',
  offline: 'common:status.offlineSaved',
  pending: 'common:status.pending',
  syncing: 'common:status.syncing',
  synced: 'common:status.synced',
  failed: 'common:status.failed',
};

const statusClasses: Record<StatusLabelStatus, string> = {
  online: 'text-success',
  offline: 'text-warning',
  pending: 'text-warning',
  syncing: 'text-ink',
  synced: 'text-success',
  failed: 'text-error',
};

const statusIcons = {
  online: Wifi,
  offline: WifiOff,
  pending: Clock3,
  syncing: RefreshCw,
  synced: Check,
  failed: AlertTriangle,
} as const;

export function StatusLabel({ status }: StatusLabelProps) {
  const { t } = useTranslation();
  const Icon = statusIcons[status];

  return (
    <span
      aria-live="polite"
      className={`inline-flex min-h-12 items-center gap-2 font-semibold ${statusClasses[status]}`}
    >
      <Icon aria-hidden="true" size={24} strokeWidth={1.75} />
      {t(statusLabels[status])}
    </span>
  );
}
