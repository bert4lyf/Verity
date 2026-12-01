import { useTranslation } from 'react-i18next';
import type { TrustLevel } from '../types';

interface TrustBadgeProps {
  level: TrustLevel;
}

const trustLabels: Record<TrustLevel, string> = {
  self_declared: 'common:trust.selfDeclared',
  evidence_backed: 'common:trust.evidenceBacked',
  verified: 'common:trust.verified',
};

const trustColors: Record<TrustLevel, string> = {
  self_declared: 'bg-amber-100 text-trust-self_declared',
  evidence_backed: 'bg-green-100 text-trust-evidence_backed',
  verified: 'bg-blue-100 text-trust-verified',
};

export function TrustBadge({ level }: TrustBadgeProps) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex min-h-12 items-center rounded-full px-4 py-2 font-semibold ${trustColors[level]}`}
    >
      {t(trustLabels[level])}
    </span>
  );
}
