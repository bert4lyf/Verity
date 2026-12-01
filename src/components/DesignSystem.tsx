import type { ReactNode, Ref } from 'react';
import { AlertTriangle, Camera, Info, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StageName } from '../types';

type NoticeKind = 'info' | 'warning' | 'error';

const noticeClasses: Record<NoticeKind, string> = {
  info: 'border-strong-border bg-surface text-ink',
  warning: 'border-warning bg-warning-bg text-warning',
  error: 'border-error bg-error-bg text-error',
};

const noticeIcons = {
  info: Info,
  warning: TriangleAlert,
  error: AlertTriangle,
} as const;

export function Notice({
  kind,
  children,
  role,
}: {
  kind: NoticeKind;
  children: ReactNode;
  role?: 'alert' | 'status';
}) {
  const Icon = noticeIcons[kind];
  return (
    <div
      className={`flex items-start gap-3 border p-3 ${noticeClasses[kind]}`}
      role={role}
    >
      <Icon
        aria-hidden="true"
        className="mt-0.5 shrink-0"
        size={24}
        strokeWidth={1.75}
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ErrorSummary({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="error-summary-title"
      className="border-l-4 border-error bg-error-bg p-4 text-error"
      role="alert"
    >
      <h2
        className="flex items-center gap-2 font-semibold"
        id="error-summary-title"
      >
        <AlertTriangle aria-hidden="true" size={24} strokeWidth={1.75} />
        {t('common:form.errorSummary')}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
      <div className="max-w-reading">
        <h1 className="text-heading-lg text-ink">{title}</h1>
        {description && <p className="mt-2 text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="action-bar">{children}</div>;
}

export interface SummaryListItem {
  label: ReactNode;
  value: ReactNode;
}

export function SummaryList({ items }: { items: SummaryListItem[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {items.map((item, index) => (
        <div
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 border-b border-border py-3"
          key={index}
        >
          <dt className="min-w-0 font-semibold text-muted">{item.label}</dt>
          <dd className="min-w-0 break-words text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ children }: { children: ReactNode }) {
  return (
    <ol className="border-l border-strong-border pl-4 sm:pl-6">{children}</ol>
  );
}

export function TimelineItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <li className={`relative border-b border-border py-4 ${className}`}>
      <span
        aria-hidden="true"
        className="absolute -left-[1.55rem] top-5 h-3 w-3 rounded-full border-2 border-strong-border bg-surface sm:-left-[1.9rem]"
      />
      {children}
    </li>
  );
}

export function StageList({
  stages,
  current,
  completed,
  onSelect,
}: {
  stages: readonly StageName[];
  current: StageName;
  completed: StageName[];
  onSelect: (stage: StageName) => void;
}) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t('wizard:title')} className="grid grid-cols-5 gap-1">
      {stages.map((stage, index) => {
        const isCurrent = stage === current;
        const isComplete = completed.includes(stage);
        const canSelect = isCurrent || isComplete;
        const status = isCurrent
          ? t('wizard:stageCurrent')
          : isComplete
            ? t('wizard:stageComplete')
            : t('wizard:stageUpcoming');
        return (
          <li className="min-w-0" key={stage}>
            <button
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={t('wizard:stageAria', {
                name: t(`wizard:${stage}`),
                status,
              })}
              className={`flex min-h-[72px] w-full flex-col items-center justify-center gap-1 rounded border px-1 text-center text-xs leading-tight sm:min-h-[80px] sm:text-sm ${
                isCurrent
                  ? 'border-primary bg-primary text-white'
                  : isComplete
                    ? 'border-success bg-success-bg text-success'
                    : 'border-border bg-surface text-muted'
              }`}
              disabled={!canSelect}
              onClick={() => onSelect(stage)}
              type="button"
            >
              <span className="text-base font-bold">{index + 1}</span>
              <span className="break-words">{t(`wizard:${stage}`)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function DataTable({
  headers,
  rows,
  emptyMessage,
}: {
  headers: string[];
  rows: ReactNode[][];
  emptyMessage: string;
}) {
  return (
    <div className="overflow-hidden border border-border bg-surface">
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="hidden sm:table-header-group">
          <tr className="bg-page">
            {headers.map((header) => (
              <th
                className="break-words border-b border-strong-border p-2 font-semibold sm:p-3"
                key={header}
                scope="col"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, rowIndex) => (
              <tr className="border-b border-border" key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td
                    className="break-words p-2 align-top sm:p-3"
                    key={cellIndex}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="p-4 text-muted" colSpan={headers.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function FileCapture({
  label,
  accept,
  onChange,
  disabled,
  inputRef,
}: {
  label: string;
  accept: string;
  onChange: (file: File | undefined) => void;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <label className="file-capture inline-flex min-h-touch w-full cursor-pointer items-center justify-center gap-3 rounded border border-primary px-4 py-3 text-center font-semibold text-primary hover:bg-page">
      <Camera aria-hidden="true" size={24} strokeWidth={1.75} />
      <span>{label}</span>
      <input
        accept={accept}
        capture="environment"
        className="sr-only"
        disabled={disabled}
        ref={inputRef}
        onChange={(event) => {
          onChange(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
        type="file"
      />
    </label>
  );
}
