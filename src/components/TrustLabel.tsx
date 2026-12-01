import { Camera, Check, CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TrustLevel } from '../types';

interface TrustLabelProps {
  level: TrustLevel;
}

const trustLabels: Record<TrustLevel, string> = {
  self_declared: 'common:trust.selfDeclared',
  evidence_backed: 'common:trust.evidenceBacked',
  verified: 'common:trust.verified',
};

const trustClasses: Record<TrustLevel, string> = {
  self_declared: 'bg-warning-bg text-trust-self_declared',
  evidence_backed: 'bg-success-bg text-trust-evidence_backed',
  verified: 'bg-trust-verified-bg text-trust-verified',
};

const trustIcons = {
  self_declared: CircleHelp,
  evidence_backed: Camera,
  verified: Check,
} as const;

export function TrustLabel({ level }: TrustLabelProps) {
  const { t } = useTranslation();
  const Icon = trustIcons[level];

  return (
    <span
      className={`inline-flex min-h-12 items-center gap-2 rounded-sm px-3 py-2 font-semibold ${trustClasses[level]}`}
    >
      <Icon aria-hidden="true" size={24} strokeWidth={1.75} />
      {t(trustLabels[level])}
    </span>
  );
}
