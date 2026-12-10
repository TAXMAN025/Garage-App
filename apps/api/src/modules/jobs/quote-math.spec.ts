import { buildQuoteLines } from './quote-math.js';

const night = { id: '0190a000-0000-7000-8000-00000000000a', type: 'night', min: 5000, max: 10000 };

describe('buildQuoteLines', () => {
  it('puts the visit fee first, then labour, parts and surcharges, in integer paise', () => {
    const q = buildQuoteLines(
      {
        visitFee: 19900,
        labour: 15000,
        parts: [
          { description: 'Tube 90/100-10', quantity: 1, unitPrice: 28000 },
          { description: 'Valve', quantity: 2, unitPrice: 2550 },
        ],
        surcharges: [{ id: night.id, amount: 7500 }],
      },
      [night],
    );
    expect(q.items.map((i) => [i.itemType, i.amount])).toEqual([
      ['visit_fee', 19900],
      ['labour', 15000],
      ['part', 28000],
      ['part', 5100],
      ['surcharge', 7500],
    ]);
    expect(q.items[4]?.description).toBe('Night surcharge');
    expect(q.subtotal).toBe(68000);
    expect(q.surchargeTotal).toBe(7500);
    expect(q.total).toBe(75500);
  });

  it('drops zero labour and zero surcharges', () => {
    const q = buildQuoteLines(
      { visitFee: 19900, labour: 0, parts: [], surcharges: [{ id: night.id, amount: 0 }] },
      [{ ...night, min: 0 }],
    );
    expect(q.items).toHaveLength(1);
    expect(q.total).toBe(19900);
  });

  it('refuses surcharges the booking never showed, twice-listed, or outside their range', () => {
    const base = { visitFee: 19900, labour: 0, parts: [] };
    expect(() =>
      buildQuoteLines({ ...base, surcharges: [{ id: night.id, amount: 6000 }] }, []),
    ).toThrow(/not part of the booking/);
    expect(() =>
      buildQuoteLines(
        {
          ...base,
          surcharges: [
            { id: night.id, amount: 6000 },
            { id: night.id, amount: 6000 },
          ],
        },
        [night],
      ),
    ).toThrow(/twice/);
    expect(() =>
      buildQuoteLines({ ...base, surcharges: [{ id: night.id, amount: 12000 }] }, [night]),
    ).toThrow(/outside the range/);
    expect(() =>
      buildQuoteLines({ ...base, surcharges: [{ id: night.id, amount: 1000 }] }, [night]),
    ).toThrow(/outside the range/);
  });
});
