export type EscrowStatus =
  | 'quote'
  | 'funding'
  | 'held'
  | 'shipped'
  | 'inspection'
  | 'disputed'
  | 'release_pending'
  | 'released'
  | 'refund_pending'
  | 'refunded';

export type EscrowEvent =
  | 'start_payment'
  | 'payment_confirmed'
  | 'payment_failed'
  | 'shipment_recorded'
  | 'delivery_recorded'
  | 'accept_delivery'
  | 'raise_dispute'
  | 'review_approves_release'
  | 'review_approves_refund'
  | 'payout_confirmed'
  | 'refund_confirmed';

const transitions: Partial<
  Record<EscrowStatus, Partial<Record<EscrowEvent, EscrowStatus>>>
> = {
  quote: { start_payment: 'funding' },
  funding: { payment_confirmed: 'held', payment_failed: 'quote' },
  held: { shipment_recorded: 'shipped' },
  shipped: { delivery_recorded: 'inspection' },
  inspection: { accept_delivery: 'release_pending', raise_dispute: 'disputed' },
  disputed: {
    review_approves_release: 'release_pending',
    review_approves_refund: 'refund_pending',
  },
  release_pending: { payout_confirmed: 'released' },
  refund_pending: { refund_confirmed: 'refunded' },
};

export function transition(
  status: EscrowStatus,
  event: EscrowEvent,
): EscrowStatus {
  return transitions[status]?.[event] ?? status;
}

export function demoQuote(weightKg: number) {
  const quantityKg = Math.min(20, Math.floor(weightKg));
  const unitPrice = 4200;
  const total = quantityKg * unitPrice;
  const fee = Math.round((total * 200) / 10000);
  return { quantityKg, unitPrice, total, fee, payout: total - fee };
}
