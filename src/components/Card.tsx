import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Card({ children, className = '', ...props }: CardProps) {
  return (
    <section
      className={`rounded-2xl border border-earth-200 bg-white p-6 shadow-sm ${className}`}
      {...props}
    >
      {children}
    </section>
  );
}
