import { describe, expect, it } from 'vitest';
import {
  demoQuote,
  transition,
  type EscrowEvent,
  type EscrowStatus,
} from './escrowDemo';

const lifecycle: EscrowEvent[] = [
  'start_payment',
  'payment_confirmed',
  'shipment_recorded',
  'delivery_recorded',
];

function apply(start: EscrowStatus, events: EscrowEvent[]) {
  return events.reduce(transition, start);
}

describe('protected payment demo', () => {
  it('requires a confirmed payment and delivery acceptance before confirming payout', () => {
    expect(
      apply('quote', [
        'payment_confirmed',
        'shipment_recorded',
        'payout_confirmed',
      ]),
    ).toBe('quote');
    expect(apply('quote', ['start_payment', 'payment_failed'])).toBe('quote');
    expect(apply('quote', lifecycle)).toBe('inspection');
    expect(
      apply('quote', [...lifecycle, 'accept_delivery', 'payout_confirmed']),
    ).toBe('released');
  });

  it('holds disputed orders until a review and provider confirmation', () => {
    const events: EscrowEvent[] = [...lifecycle, 'raise_dispute'];
    expect(
      apply('quote', [...events, 'accept_delivery', 'payout_confirmed']),
    ).toBe('disputed');
    expect(apply('quote', [...events, 'review_approves_refund'])).toBe(
      'refund_pending',
    );
    expect(
      apply('quote', [...events, 'review_approves_refund', 'refund_confirmed']),
    ).toBe('refunded');
  });

  it('quotes against available stock and balances the fee and payout in pesewas', () => {
    const quote = demoQuote(12);
    expect(quote).toEqual({
      quantityKg: 12,
      unitPrice: 4200,
      total: 50400,
      fee: 1008,
      payout: 49392,
    });
  });
});
