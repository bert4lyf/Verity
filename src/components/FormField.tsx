import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { AlertTriangle } from 'lucide-react';

interface FormFieldProps {
  label: string;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}

export function FormField({ label, hint, error, children }: FormFieldProps) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block font-semibold text-ink">{label}</span>
      {hint && <span className="block text-base text-muted">{hint}</span>}
      {children}
      {error && (
        <span className="flex items-start gap-2 text-base font-semibold text-error">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 shrink-0"
            size={24}
            strokeWidth={1.75}
          />
          <span>{error}</span>
        </span>
      )}
    </label>
  );
}

export function TextField(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...props} className={`form-control ${props.className ?? ''}`} />
  );
}

export function NumberField(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`form-control ${props.className ?? ''}`}
      inputMode="decimal"
      type="number"
    />
  );
}

export function DateField(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`form-control ${props.className ?? ''}`}
      type="date"
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`form-control ${props.className ?? ''}`} />
  );
}
