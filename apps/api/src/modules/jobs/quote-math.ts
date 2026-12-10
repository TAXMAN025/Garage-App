import type { QuoteItemType } from '@garage/shared-types';

/** Pure quote arithmetic (integer paise only). */

export interface QuoteLine {
  itemType: QuoteItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface SnapshotSurcharge {
  id: string;
  type: string;
  min: number;
  max: number;
}

export interface QuoteDraftInput {
  visitFee: number;
  labour: number;
  parts: { description: string; quantity: number; unitPrice: number }[];
  surcharges: { id: string; amount: number }[];
}

const SURCHARGE_LABEL: Record<string, string> = {
  night: 'Night surcharge',
  rain: 'Rain surcharge',
  highway: 'Highway surcharge',
  festival: 'Festival surcharge',
  peak: 'Peak-hour surcharge',
};

export class QuoteRuleError extends Error {}

/**
 * Build the line items and totals. The visit fee always comes first (from the booking's price
 * snapshot, never from the app); surcharges must be ones the booking already showed, each within
 * the range shown.
 */
export function buildQuoteLines(
  input: QuoteDraftInput,
  allowed: SnapshotSurcharge[],
): { items: QuoteLine[]; subtotal: number; surchargeTotal: number; total: number } {
  const items: QuoteLine[] = [
    {
      itemType: 'visit_fee',
      description: 'Visit fee',
      quantity: 1,
      unitPrice: input.visitFee,
      amount: input.visitFee,
    },
  ];
  if (input.labour > 0)
    items.push({
      itemType: 'labour',
      description: 'Labour',
      quantity: 1,
      unitPrice: input.labour,
      amount: input.labour,
    });
  for (const p of input.parts)
    items.push({
      itemType: 'part',
      description: p.description,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
      amount: p.unitPrice * p.quantity,
    });
  let surchargeTotal = 0;
  const seen = new Set<string>();
  for (const s of input.surcharges) {
    const rule = allowed.find((a) => a.id === s.id);
    if (!rule) throw new QuoteRuleError('That surcharge was not part of the booking');
    if (seen.has(s.id)) throw new QuoteRuleError('A surcharge is listed twice');
    seen.add(s.id);
    if (s.amount < rule.min || s.amount > rule.max)
      throw new QuoteRuleError('A surcharge is outside the range the customer was shown');
    if (s.amount === 0) continue;
    surchargeTotal += s.amount;
    items.push({
      itemType: 'surcharge',
      description: SURCHARGE_LABEL[rule.type] ?? 'Surcharge',
      quantity: 1,
      unitPrice: s.amount,
      amount: s.amount,
    });
  }
  const subtotal = items
    .filter((i) => i.itemType !== 'surcharge')
    .reduce((sum, i) => sum + i.amount, 0);
  return { items, subtotal, surchargeTotal, total: subtotal + surchargeTotal };
}
