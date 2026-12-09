import type { Paise } from './enums';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const inrPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Display-only: 125000 → "₹1,250" (whole rupees) or "₹1,250.50" when paise remain. */
export function formatPaise(amount: Paise): string {
  if (!Number.isInteger(amount)) throw new Error(`Money must be integer paise, got ${amount}`);
  return amount % 100 === 0 ? inr.format(amount / 100) : inrPaise.format(amount / 100);
}

/** Display-only range: "₹299 – ₹599". */
export function formatPaiseRange(min: Paise, max: Paise): string {
  return min === max ? formatPaise(min) : `${formatPaise(min)} – ${formatPaise(max)}`;
}

/** Whole rupees to paise, for literals in mocks and seeds. */
export const rupees = (r: number): Paise => Math.round(r * 100);
