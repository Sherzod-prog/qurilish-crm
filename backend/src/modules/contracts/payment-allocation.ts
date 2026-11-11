import { ContractStatus, ScheduleStatus } from '../../generated/prisma/enums.js';
import { PrismaTx } from '../../common/types.js';
import { D, Decimal, startOfDay } from '../../common/utils/money.js';

function statusFor(amount: Decimal, paid: Decimal, dueDate: Date): ScheduleStatus {
  if (paid.gte(amount)) return ScheduleStatus.PAID;
  if (dueDate < startOfDay()) return ScheduleStatus.OVERDUE;
  return paid.gt(0) ? ScheduleStatus.PARTIAL : ScheduleStatus.PENDING;
}

/**
 * To'lovni grafik qatorlariga FIFO tartibda (eng eski muddatdan) taqsimlaydi.
 * Ortiqcha summa oxirgi qatorga yoziladi (avans sifatida).
 * Tranzaksiya ichida chaqirilishi shart.
 */
export async function allocatePayment(tx: PrismaTx, contractId: string, amount: Decimal) {
  const rows = await tx.paymentSchedule.findMany({
    where: { contractId },
    orderBy: { index: 'asc' },
  });
  let left = amount;
  for (let i = 0; i < rows.length && left.gt(0); i++) {
    const row = rows[i];
    const isLast = i === rows.length - 1;
    const debt = D(row.amount).sub(row.paidAmount);
    if (debt.lte(0) && !isLast) continue;
    const pay = isLast ? left : Decimal.min(debt, left);
    const paid = D(row.paidAmount).add(pay);
    left = left.sub(pay);
    await tx.paymentSchedule.update({
      where: { id: row.id },
      data: { paidAmount: paid, status: statusFor(D(row.amount), paid, row.dueDate) },
    });
  }
  await refreshContractTotals(tx, contractId);
}

/** To'lov bekor qilinganda — oxirgi qatordan boshlab (LIFO) qaytaradi */
export async function deallocatePayment(tx: PrismaTx, contractId: string, amount: Decimal) {
  const rows = await tx.paymentSchedule.findMany({
    where: { contractId },
    orderBy: { index: 'desc' },
  });
  let left = amount;
  for (const row of rows) {
    if (left.lte(0)) break;
    const paidNow = D(row.paidAmount);
    if (paidNow.lte(0)) continue;
    const back = Decimal.min(paidNow, left);
    const paid = paidNow.sub(back);
    left = left.sub(back);
    await tx.paymentSchedule.update({
      where: { id: row.id },
      data: { paidAmount: paid, status: statusFor(D(row.amount), paid, row.dueDate) },
    });
  }
  await refreshContractTotals(tx, contractId);
}

async function refreshContractTotals(tx: PrismaTx, contractId: string) {
  const agg = await tx.paymentSchedule.aggregate({
    where: { contractId },
    _sum: { paidAmount: true },
  });
  const contract = await tx.contract.findUniqueOrThrow({ where: { id: contractId } });
  const paid = D(agg._sum.paidAmount);
  let status = contract.status;
  if (status !== ContractStatus.CANCELLED) {
    status = paid.gte(contract.totalAmount) ? ContractStatus.COMPLETED : ContractStatus.ACTIVE;
  }
  await tx.contract.update({
    where: { id: contractId },
    data: { paidAmount: paid, status },
  });
}
