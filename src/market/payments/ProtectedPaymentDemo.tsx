import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { demoMode, type PublicBatch } from '../catalog';
import {
  demoQuote,
  transition,
  type EscrowEvent,
  type EscrowStatus,
} from './escrowDemo';

const progress: Partial<Record<EscrowStatus, number>> = {
  quote: 0,
  funding: 1,
  held: 1,
  shipped: 2,
  inspection: 3,
  disputed: 3,
  release_pending: 4,
  released: 4,
  refund_pending: 4,
  refunded: 4,
};

const buyerActions: Partial<Record<EscrowStatus, EscrowEvent[]>> = {
  quote: ['start_payment'],
  inspection: ['accept_delivery', 'raise_dispute'],
};

const simulationActions: Partial<Record<EscrowStatus, EscrowEvent[]>> = {
  funding: ['payment_confirmed', 'payment_failed'],
  held: ['shipment_recorded'],
  shipped: ['delivery_recorded'],
  disputed: ['review_approves_refund', 'review_approves_release'],
  release_pending: ['payout_confirmed'],
  refund_pending: ['refund_confirmed'],
};

export function ProtectedPaymentDemo({ batch }: { batch: PublicBatch }) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<EscrowStatus>('quote');
  const [inspectionEnds, setInspectionEnds] = useState<number>();
  const [notice, setNotice] = useState(false);
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState('mobileMoney');
  const quote = demoQuote(batch.weight_kg);
  if (!demoMode || quote.quantityKg < 1) return null;

  const currency = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'currency',
    currency: 'GHS',
    currencyDisplay: 'code',
  });
  const money = (pesewas: number) => currency.format(pesewas / 100);
  const current = progress[status] ?? 0;

  function action(event: EscrowEvent) {
    if (
      event === 'raise_dispute' &&
      (!inspectionEnds || Date.now() >= inspectionEnds)
    ) {
      setNotice(true);
      return;
    }
    if (event === 'delivery_recorded') {
      setInspectionEnds(Date.now() + 72 * 60 * 60 * 1000);
    }
    if (
      event === 'accept_delivery' &&
      !window.confirm(t('common:escrow.confirmRelease'))
    )
      return;
    setNotice(false);
    setStatus((previous) => transition(previous, event));
  }

  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-surface"
      aria-labelledby="protected-payment-title"
      id="protected-payment"
    >
      <div className="space-y-2 bg-primary p-5 text-white sm:p-7">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck aria-hidden="true" size={19} />
          {t('common:escrow.demo')}
        </p>
        <h2 className="text-2xl font-bold" id="protected-payment-title">
          {t('common:escrow.title')}
        </h2>
        <p>{t('common:escrow.intro')}</p>
      </div>
      <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <h3 className="text-heading-sm">{t('common:escrow.quote')}</h3>
          <p className="text-sm text-muted">
            {batch.code} · {t('common:market.kg', { amount: quote.quantityKg })}{' '}
            · {t('common:escrow.unitPrice', { amount: money(quote.unitPrice) })}
          </p>
          <dl className="divide-y divide-border rounded-lg border border-border">
            {(
              [
                ['buyerTotal', quote.total],
                ['platformFee', quote.fee],
                ['sellerPayout', quote.payout],
              ] as const
            ).map(([key, amount]) => (
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"
                key={key}
              >
                <dt>{t('common:escrow.' + key)}</dt>
                <dd className="font-bold">{money(amount)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted">{t('common:escrow.terms')}</p>
          <ol
            className="flex flex-wrap gap-2"
            aria-label={t('common:escrow.progress')}
          >
            {['agreement', 'deposit', 'shipment', 'review', 'settlement'].map(
              (step, index) => (
                <li
                  aria-current={index === current ? 'step' : undefined}
                  className={`rounded px-2 py-1 text-xs font-semibold ${index <= current ? 'bg-success-bg text-success' : 'bg-page text-muted'}`}
                  key={step}
                >
                  {t('common:escrow.steps.' + step)}
                </li>
              ),
            )}
          </ol>
        </div>

        <div className="min-w-0 space-y-4 rounded-xl border border-border bg-page p-4">
          <div role="status">
            <h3 className="text-heading-sm">
              {t('common:escrow.status.' + status)}
            </h3>
            <p className="mt-1 text-muted">
              {t('common:escrow.details.' + status)}
            </p>
          </div>
          {status === 'quote' && (
            <label className="grid gap-1 font-semibold">
              {t('common:escrow.method')}
              <select
                className="form-control"
                value={method}
                onChange={(event) => setMethod(event.target.value)}
              >
                <option value="mobileMoney">
                  {t('common:escrow.mobileMoney')}
                </option>
                <option value="bankTransfer">
                  {t('common:escrow.bankTransfer')}
                </option>
              </select>
            </label>
          )}
          {status === 'funding' && (
            <p className="text-sm font-semibold">
              {t('common:escrow.' + method)}
            </p>
          )}
          {status === 'inspection' && inspectionEnds && (
            <p className="text-sm font-semibold">
              {t('common:escrow.inspectionDeadline', {
                date: new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Africa/Accra',
                }).format(inspectionEnds),
              })}
            </p>
          )}
          {notice && <p role="alert">{t('common:escrow.inspectionExpired')}</p>}
          {status === 'inspection' && (
            <label className="grid gap-1 font-semibold">
              {t('common:escrow.reason')}
              <textarea
                className="form-control"
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
          )}
          {status === 'disputed' && (
            <p className="break-words text-sm">{reason.trim()}</p>
          )}
          {buyerActions[status]?.map((event) => (
            <button
              className="min-h-touch w-full rounded bg-primary px-3 font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              disabled={event === 'raise_dispute' && !reason.trim()}
              key={event}
              onClick={() => action(event)}
              type="button"
            >
              {t('common:escrow.actions.' + event)}
            </button>
          ))}
          {simulationActions[status] && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-sm font-semibold">
                {t('common:escrow.simulationControls')}
              </p>
              {simulationActions[status].map((event) => (
                <button
                  className="min-h-touch w-full rounded border border-strong-border bg-surface px-3 font-semibold text-primary hover:bg-page"
                  key={event}
                  onClick={() => action(event)}
                  type="button"
                >
                  {t('common:escrow.actions.' + event)}
                </button>
              ))}
            </div>
          )}
          {(status === 'released' || status === 'refunded') && (
            <button
              className="min-h-touch min-w-12 font-semibold text-primary underline"
              onClick={() => {
                setReason('');
                setInspectionEnds(undefined);
                setNotice(false);
                setMethod('mobileMoney');
                setStatus('quote');
              }}
              type="button"
            >
              {t('common:escrow.restart')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
