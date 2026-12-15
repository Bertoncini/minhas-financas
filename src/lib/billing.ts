import { shiftMonth } from "./finance";
import { Account, Transaction } from "./supabase";

/** Como agrupar as compras de cartão por mês. */
export type CardMonthMode = "BILL" | "PURCHASE";

const monthDiff = (from: string, to: string) => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

/**
 * Estima a fatura (mês de vencimento) pela data de fechamento do cartão.
 * Compra antes do dia do fechamento entra na fatura que fecha no mesmo mês; no dia ou depois,
 * na seguinte. Depois soma a distância entre fechamento e vencimento (0 ou 1 mês).
 */
export function estimateBillMonth(purchaseDate: string, acc: Account): string | null {
  if (!acc.close_date) return null;
  const closeDay = Number(acc.close_date.slice(8, 10));
  let offset = acc.due_date ? monthDiff(acc.close_date.slice(0, 7), acc.due_date.slice(0, 7)) : 0;
  if (offset < 0 || offset > 1) offset = 0;
  const pm = purchaseDate.slice(0, 7);
  const pd = Number(purchaseDate.slice(8, 10));
  const closeMonth = pd < closeDay ? pm : shiftMonth(pm, 1);
  return shiftMonth(closeMonth, offset);
}

/**
 * Define month_key de cada transação (o mês em que ela aparece no app).
 * Contas: mês da data. Cartões no modo BILL: mês da fatura enviado pelo banco ou, sem ele, estimado.
 */
export function assignMonths(txs: Transaction[], accounts: Account[], mode: CardMonthMode): Transaction[] {
  const accById = new Map(accounts.map((a) => [a.id, a]));
  return txs.map((t) => {
    const acc = accById.get(t.account_id);
    if (acc?.type !== "CREDIT") return { ...t, month_key: t.date.slice(0, 7) };
    const purchase = t.purchase_date ?? t.date.slice(0, 10);
    const estimated = t.bill_month ? null : estimateBillMonth(purchase, acc);
    const bill = t.bill_month ?? estimated;
    return {
      ...t,
      bill_month_effective: bill ?? undefined,
      bill_estimated: !t.bill_month && !!estimated,
      month_key: mode === "BILL" && bill ? bill : t.date.slice(0, 7),
    };
  });
}

const MONTH_ABBR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-12" vira "Dez/26". */
export const billLabel = (month: string) => `${MONTH_ABBR[Number(month.slice(5, 7)) - 1]}/${month.slice(2, 4)}`;
