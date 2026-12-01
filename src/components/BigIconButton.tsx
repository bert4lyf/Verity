import type { ReactNode } from 'react';
import { Button } from './Button';

interface BigIconButtonProps {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}

export function BigIconButton({
  icon,
  label,
  hint,
  onClick,
}: BigIconButtonProps) {
  return (
    <Button
      aria-label={`${label}. ${hint}`}
      className="min-h-40 w-full flex-col items-start gap-3 p-6 text-left"
      onClick={onClick}
      variant="secondary"
    >
      <span aria-hidden="true" className="text-4xl">
        {icon}
      </span>
      <span className="text-xl font-bold">{label}</span>
      <span className="text-base font-normal text-earth-700">{hint}</span>
    </Button>
  );
}
