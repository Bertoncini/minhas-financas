import { shiftMonth } from "./finance";
import { Account, CardBill, Transaction } from "./supabase";

/** Como agrupar as compras de cartão por mês. */
export type CardMonthMode = "BILL" | "PURCHASE";

const monthDiff = (from: string, to: string) => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

/**
 * Estima o mês de vencimento pela data de fechamento.
 * Compra antes do dia do fechamento entra na fatura que fecha no mesmo mês; no dia ou depois,
 * na seguinte. Depois soma a distância entre fechamento e vencimento (0 ou 1 mês).
 */
export function estimateDueMonth(purchaseDate: string, closeDate: string, dueDate: string | null): string {
  const closeDay = Number(closeDate.slice(8, 10));
  let offset = dueDate ? monthDiff(closeDate.slice(0, 7), dueDate.slice(0, 7)) : 0;
  if (offset < 0 || offset > 1) offset = 0;
  const pm = purchaseDate.slice(0, 7);
  const pd = Number(purchaseDate.slice(8, 10));
  const closeMonth = pd < closeDay ? pm : shiftMonth(pm, 1);
  return shiftMonth(closeMonth, offset);
}

/** Valor que mais aparece (empate: o primeiro encontrado). */
function mostCommon(values: number[]): number | undefined {
  const count = new Map<number, number>();
  let best: number | undefined;
  for (const v of values) {
    const n = (count.get(v) ?? 0) + 1;
    count.set(v, n);
    if (best === undefined || n > (count.get(best) ?? 0)) best = v;
  }
  return best;
}

/**
 * Define month_key de cada transação (o mês em que ela aparece no app).
 * Contas: mês da data. Cartões no modo BILL: mês do vencimento da fatura, ou seja, quando ela é paga.
 *
 * Mês do vencimento, em ordem de confiança:
 * 1. Fatura fechada: vencimento da fatura ligada pelo bill_id.
 * 2. Fatura aberta: mês informado pelo banco (bill_month) + a diferença que esse cartão
 *    costuma ter entre bill_month e o vencimento (aprendida com as faturas fechadas).
 * 3. Sem dado de fatura: estimativa pelo fechamento da fatura mais recente do cartão.
 */
export function assignMonths(
  txs: Transaction[],
  accounts: Account[],
  mode: CardMonthMode,
  bills: CardBill[] = [],
): Transaction[] {
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const dueById = new Map(bills.map((b) => [b.pluggy_id, b.due_date.slice(0, 7)]));

  // Diferença entre o mês informado pelo banco e o vencimento, por cartão.
  const diffs = new Map<string, number[]>();
  for (const t of txs) {
    const due = t.bill_id ? dueById.get(t.bill_id) : undefined;
    if (!due || !t.bill_month) continue;
    diffs.set(t.account_id, [...(diffs.get(t.account_id) ?? []), monthDiff(t.bill_month, due)]);
  }
  const offsetByAccount = new Map([...diffs].map(([acc, list]) => [acc, mostCommon(list)]));

  // Fechamento mais recente de cada cartão, para a estimativa.
  const latestBill = new Map<string, CardBill>();
  for (const b of bills) {
    if (!b.closing_date) continue;
    const cur = latestBill.get(b.account_id);
    if (!cur || b.due_date > cur.due_date) latestBill.set(b.account_id, b);
  }

  return txs.map((t) => {
    const acc = accById.get(t.account_id);
    if (acc?.type !== "CREDIT") return { ...t, month_key: t.date.slice(0, 7) };

    let due: string | undefined = t.bill_id ? dueById.get(t.bill_id) : undefined;
    let estimated = false;
    if (!due && t.bill_month) {
      const offset = offsetByAccount.get(t.account_id);
      due = offset !== undefined ? shiftMonth(t.bill_month, offset) : t.bill_month;
      estimated = offset === undefined;
    }
    if (!due) {
      const purchase = t.purchase_date ?? t.date.slice(0, 10);
      const ref = latestBill.get(t.account_id);
      if (ref?.closing_date) {
        due = estimateDueMonth(purchase, ref.closing_date, ref.due_date);
        estimated = true;
      } else if (acc.close_date) {
        due = estimateDueMonth(purchase, acc.close_date, acc.due_date);
        estimated = true;
      }
    }
    return {
      ...t,
      bill_month_effective: due,
      bill_estimated: estimated,
      month_key: mode === "BILL" && due ? due : t.date.slice(0, 7),
    };
  });
}

const MONTH_ABBR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-12" vira "Dez/26". */
export const billLabel = (month: string) => `${MONTH_ABBR[Number(month.slice(5, 7)) - 1]}/${month.slice(2, 4)}`;
