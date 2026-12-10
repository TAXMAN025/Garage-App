import type { Paise, Quote, QuoteItem } from '@garage/shared-types';
import { create } from 'zustand';

export interface PartLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: Paise;
}

interface QuoteDraft {
  notes: string;
  /** `key` once uploaded to private storage (live). */
  photos: { uri: string; key?: string }[];
  labour: Paise;
  parts: PartLine[];
  update: (patch: Partial<Pick<QuoteDraft, 'notes' | 'photos' | 'labour' | 'parts'>>) => void;
  reset: () => void;
}

export const useQuoteDraft = create<QuoteDraft>((set) => ({
  notes: '',
  photos: [],
  labour: 0,
  parts: [],
  update: (patch) => set(patch),
  reset: () => set({ notes: '', photos: [], labour: 0, parts: [] }),
}));

/** "149.50" → 14950 paise. Integer maths only past this point. */
export function rupeesInputToPaise(input: string): Paise | null {
  const clean = input.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  const [whole = '0', frac = ''] = clean.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** Builds the v2+ quote: visit fee + labour + parts, all integer paise. */
export function buildQuote(
  jobId: string,
  visitFee: Paise,
  labour: Paise,
  parts: PartLine[],
  notes: string,
): Quote {
  const items: QuoteItem[] = [
    {
      id: 'qi-visit',
      itemType: 'visit_fee',
      description: 'Visit fee',
      quantity: 1,
      unitPrice: visitFee,
      amount: visitFee,
    },
    ...(labour > 0
      ? [
          {
            id: 'qi-labour',
            itemType: 'labour' as const,
            description: 'Labour',
            quantity: 1,
            unitPrice: labour,
            amount: labour,
          },
        ]
      : []),
    ...parts.map((p) => ({
      id: p.id,
      itemType: 'part' as const,
      description: p.description,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
      amount: p.unitPrice * p.quantity,
    })),
  ];
  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  return {
    id: `quote-${Date.now()}`,
    jobId,
    version: 2,
    status: 'sent',
    diagnosisNotes: notes || null,
    items,
    subtotal,
    surchargeTotal: 0,
    discountTotal: 0,
    taxTotal: 0,
    total: subtotal,
  };
}
