import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border border-primary bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-strong-border bg-surface text-ink hover:bg-page',
  quiet: 'border border-transparent bg-transparent text-ink hover:bg-page',
  danger: 'border border-error bg-error-bg text-error hover:bg-white',
};

export function Button({
  children,
  className = '',
  variant = 'primary',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-touch items-center justify-center rounded px-4 py-2 text-center font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${className}`}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}
