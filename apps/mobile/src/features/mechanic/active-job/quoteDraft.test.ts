import { buildQuote, rupeesInputToPaise } from './quoteDraft';

describe('rupeesInputToPaise', () => {
  it.each([
    ['150', 15000],
    ['149.5', 14950],
    ['149.05', 14905],
    ['1,250', 125000],
    ['₹ 99', 9900],
  ])('%s → %d paise', (input, paise) => {
    expect(rupeesInputToPaise(input)).toBe(paise);
  });

  it.each(['', 'abc', '1.234', '-5'])('rejects %p', (input) => {
    expect(rupeesInputToPaise(input)).toBeNull();
  });
});

describe('buildQuote', () => {
  it('sums visit fee, labour and parts × quantity in integer paise', () => {
    const q = buildQuote(
      'job-1',
      19900,
      15000,
      [{ id: 'p1', description: 'Tube', quantity: 2, unitPrice: 10050 }],
      'torn',
    );
    expect(q.items.map((i) => i.amount)).toEqual([19900, 15000, 20100]);
    expect(q.total).toBe(55000);
    expect(Number.isInteger(q.total)).toBe(true);
    expect(q.version).toBe(2);
  });

  it('omits labour when zero', () => {
    const q = buildQuote('job-1', 19900, 0, [], '');
    expect(q.items).toHaveLength(1);
    expect(q.diagnosisNotes).toBeNull();
  });
});
