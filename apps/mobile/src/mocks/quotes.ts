import { type Invoice, type Quote, rupees } from '@garage/shared-types';
import { jobsByStatus } from './jobs';

/** Revised quote (v2) for the quote_pending job. */
export const revisedQuote: Quote = {
  id: 'quote-2',
  jobId: jobsByStatus.quote_pending.id,
  version: 2,
  status: 'sent',
  diagnosisNotes: 'Tube is torn near the valve; patch won’t hold. Replacing the tube.',
  items: [
    {
      id: 'qi-1',
      itemType: 'visit_fee',
      description: 'Visit fee',
      quantity: 1,
      unitPrice: rupees(199),
      amount: rupees(199),
    },
    {
      id: 'qi-2',
      itemType: 'labour',
      description: 'Tube replacement labour',
      quantity: 1,
      unitPrice: rupees(150),
      amount: rupees(150),
    },
    {
      id: 'qi-3',
      itemType: 'part',
      description: 'Tube 90/100-10 (MRF)',
      quantity: 1,
      unitPrice: rupees(200),
      amount: rupees(200),
    },
  ],
  subtotal: rupees(549),
  surchargeTotal: 0,
  discountTotal: 0,
  taxTotal: 0,
  total: rupees(549),
};

export const invoice: Invoice = {
  id: 'inv-1',
  jobId: jobsByStatus.paid.id,
  invoiceNumber: 'GRG/26-27/000142',
  taxableAmount: rupees(550),
  cgst: rupees(49.5),
  sgst: rupees(49.5),
  total: rupees(649),
  issuedAt: jobsByStatus.paid.createdAt,
};
