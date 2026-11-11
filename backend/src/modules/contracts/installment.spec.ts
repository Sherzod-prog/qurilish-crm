import { calculateInstallment } from './installment.js';

describe('calculateInstallment', () => {
  const signedAt = new Date(2026, 0, 31);

  it("grafik yig'indisi umumiy summaga teng (yaxlitlash qoldig'i oxirgi oyda)", () => {
    const r = calculateInstallment({
      area: 65.5,
      pricePerM2: 777.77,
      discountPercent: 3,
      downPayment: 10000,
      months: 7,
      signedAt,
    });
    const sum = r.schedule.reduce((s, row) => s.add(row.amount), r.schedule[0].amount.mul(0));
    expect(sum.toFixed(2)).toBe(r.totalAmount.toFixed(2));
    expect(r.schedule).toHaveLength(8);
    expect(r.schedule[0].index).toBe(0);
  });

  it("oy oxiridagi sanalarni to'g'ri siljitadi (31-yanvar -> 28/29-fevral)", () => {
    const r = calculateInstallment({ area: 50, pricePerM2: 1000, months: 3, signedAt });
    const feb = r.schedule.find((s) => s.index === 1)!.dueDate;
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBeGreaterThanOrEqual(28);
  });

  it("to'liq to'lov (0 oy) — bitta qator", () => {
    const r = calculateInstallment({ area: 40, pricePerM2: 1000, discountAmount: 2000, months: 0, signedAt });
    expect(r.schedule).toHaveLength(1);
    expect(r.totalAmount.toFixed(2)).toBe('38000.00');
  });

  it("boshlang'ich to'lov summadan katta bo'lsa xato beradi", () => {
    expect(() =>
      calculateInstallment({ area: 10, pricePerM2: 100, downPayment: 5000, months: 2, signedAt }),
    ).toThrow();
  });
});
