import { BadRequestException } from '@nestjs/common';
import { D, Decimal, Num, addMonths, round2 } from '../../common/utils/money.js';

export interface InstallmentInput {
  area: Num;
  pricePerM2: Num;
  /** Chegirma foizda (0-100) */
  discountPercent?: number;
  /** Chegirma summada */
  discountAmount?: Num;
  /** Boshlang'ich to'lov summasi */
  downPayment?: Num;
  /** Boshlang'ich to'lov foizda (downPayment berilmasa) */
  downPaymentPercent?: number;
  /** Bo'lib to'lash oylari soni (0 = to'liq to'lov) */
  months: number;
  /** Shartnoma sanasi (boshlang'ich to'lov muddati) */
  signedAt: Date;
  /** Birinchi oylik to'lov sanasi (default: signedAt + 1 oy) */
  firstPaymentDate?: Date;
}

export interface ScheduleRow {
  index: number;
  dueDate: Date;
  amount: Decimal;
}

export interface InstallmentResult {
  basePrice: Decimal;
  discount: Decimal;
  totalAmount: Decimal;
  downPayment: Decimal;
  remaining: Decimal;
  months: number;
  monthlyPayment: Decimal;
  schedule: ScheduleRow[];
}

/**
 * Rassrochka kalkulyatori.
 * Oylik to'lov teng bo'linadi, yaxlitlash qoldig'i oxirgi oyga qo'shiladi —
 * shunda grafik yig'indisi har doim umumiy summaga teng bo'ladi.
 */
export function calculateInstallment(input: InstallmentInput): InstallmentResult {
  const basePrice = round2(D(input.area).mul(input.pricePerM2));

  let discount = D(0);
  if (input.discountAmount !== undefined) discount = round2(input.discountAmount);
  else if (input.discountPercent) discount = round2(basePrice.mul(input.discountPercent).div(100));
  if (discount.lt(0) || discount.gt(basePrice)) {
    throw new BadRequestException("Chegirma noto'g'ri");
  }
  const totalAmount = basePrice.sub(discount);

  let downPayment = D(0);
  if (input.downPayment !== undefined) downPayment = round2(input.downPayment);
  else if (input.downPaymentPercent) {
    downPayment = round2(totalAmount.mul(input.downPaymentPercent).div(100));
  }
  if (downPayment.lt(0) || downPayment.gt(totalAmount)) {
    throw new BadRequestException("Boshlang'ich to'lov umumiy summadan oshmasligi kerak");
  }

  const months = input.months;
  const remaining = totalAmount.sub(downPayment);
  const schedule: ScheduleRow[] = [];

  if (months === 0) {
    // To'liq to'lov: butun summa bitta qatorda
    schedule.push({ index: 0, dueDate: input.signedAt, amount: totalAmount });
    return {
      basePrice,
      discount,
      totalAmount,
      downPayment: totalAmount,
      remaining: D(0),
      months: 0,
      monthlyPayment: D(0),
      schedule,
    };
  }

  if (downPayment.gt(0)) {
    schedule.push({ index: 0, dueDate: input.signedAt, amount: downPayment });
  }

  const monthly = remaining.div(months).toDecimalPlaces(2, Decimal.ROUND_DOWN);
  const first = input.firstPaymentDate ?? addMonths(input.signedAt, 1);
  let allocated = D(0);
  for (let i = 1; i <= months; i++) {
    const amount = i === months ? remaining.sub(allocated) : monthly;
    allocated = allocated.add(amount);
    schedule.push({ index: i, dueDate: addMonths(first, i - 1), amount });
  }

  return {
    basePrice,
    discount,
    totalAmount,
    downPayment,
    remaining,
    months,
    monthlyPayment: monthly,
    schedule,
  };
}
