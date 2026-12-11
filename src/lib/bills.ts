import { daysInMonth, isExpense, norm, shiftMonth } from "./finance";
import { Account, Transaction } from "./supabase";

export interface Bill {
  id: string;
  household_id: string;
  name: string;
  pattern: string | null;
  expected_amount: number | null;
  due_day: number;
  frequency: "MONTHLY" | "YEARLY";
  due_month: number | null;
  active: boolean;
  created_at: string;
}

export interface BillPayment {
  id: string;
  bill_id: string;
  period: string; // YYYY-MM (mensal) ou YYYY (anual)
  amount: number | null;
}

export type BillStatus = "PAID" | "OVERDUE" | "SOON" | "PENDING";

export interface BillInstance {
  bill: Bill;
  period: string;
  dueDate: string; // YYYY-MM-DD
  status: BillStatus;
  paidBy: "AUTO" | "MANUAL" | null;
  paidTx: Transaction[];
  paidAmount: number | null;
  /** Valor pago no período anterior com pagamento identificado. */
  reference: number | null;
  daysToDue: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Dias desde 1970 para uma data YYYY-MM-DD, sem influência de fuso. */
const dayNum = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Distância máxima, em dias, entre o vencimento e o pagamento para ligar os dois. */
const tolerance = (b: Bill) => (b.frequency === "YEARLY" ? 60 : 20);
const soonDays = (b: Bill) => (b.frequency === "YEARLY" ? 30 : 7);

export function dueDateFor(bill: Bill, period: string): string {
  if (bill.frequency === "YEARLY") {
    const month = bill.due_month ?? 1;
    const day = Math.min(bill.due_day, daysInMonth(`${period}-${pad(month)}`));
    return `${period}-${pad(month)}-${pad(day)}`;
  }
  return `${period}-${pad(Math.min(bill.due_day, daysInMonth(period)))}`;
}

/** Período da data, mais o anterior e o seguinte. */
function neighborPeriods(bill: Bill, date: string): string[] {
  if (bill.frequency === "YEARLY") {
    const y = Number(date.slice(0, 4));
    return [y - 1, y, y + 1].map(String);
  }
  const m = date.slice(0, 7);
  return [shiftMonth(m, -1), m, shiftMonth(m, 1)];
}

/** Liga cada transação ao vencimento mais próximo. Retorna período -> transações. */
export function assignTransactions(
  bill: Bill,
  txs: Transaction[],
  accById: Map<string, Account>,
): Map<string, Transaction[]> {
  const result = new Map<string, Transaction[]>();
  const p = norm(bill.pattern ?? "");
  if (!p) return result;
  for (const t of txs) {
    if (!t.description || !norm(t.description).includes(p)) continue;
    if (!isExpense(t, accById.get(t.account_id))) continue;
    const day = t.date.slice(0, 10);
    let best: string | null = null;
    let bestDiff = Infinity;
    for (const per of neighborPeriods(bill, day)) {
      const diff = Math.abs(dayNum(day) - dayNum(dueDateFor(bill, per)));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = per;
      }
    }
    if (best && bestDiff <= tolerance(bill)) {
      result.set(best, [...(result.get(best) ?? []), t]);
    }
  }
  return result;
}

const sumAbs = (txs: Transaction[]) => txs.reduce((s, t) => s + Math.abs(t.amount), 0);

export function buildInstance(
  bill: Bill,
  period: string,
  assigned: Map<string, Transaction[]>,
  payments: BillPayment[],
): BillInstance {
  const dueDate = dueDateFor(bill, period);
  const today = todayStr();
  const daysToDue = dayNum(dueDate) - dayNum(today);
  const auto = assigned.get(period) ?? [];
  const manual = payments.find((p) => p.bill_id === bill.id && p.period === period);

  let status: BillStatus;
  let paidBy: BillInstance["paidBy"] = null;
  if (auto.length > 0) {
    status = "PAID";
    paidBy = "AUTO";
  } else if (manual) {
    status = "PAID";
    paidBy = "MANUAL";
  } else if (daysToDue < 0) {
    status = "OVERDUE";
  } else if (daysToDue <= soonDays(bill)) {
    status = "SOON";
  } else {
    status = "PENDING";
  }

  const earlier = [...assigned.keys()].filter((k) => k < period).sort();
  const last = earlier.length ? earlier[earlier.length - 1] : null;

  return {
    bill,
    period,
    dueDate,
    status,
    paidBy,
    paidTx: auto,
    paidAmount: auto.length ? sumAbs(auto) : manual?.amount ?? null,
    reference: last ? sumAbs(assigned.get(last)!) : null,
    daysToDue,
  };
}

/** Contas pendentes que vencem em breve ou estão atrasadas (mês anterior, atual e seguinte). */
export function buildAlerts(
  bills: Bill[],
  payments: BillPayment[],
  txs: Transaction[],
  accounts: Account[],
): BillInstance[] {
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const today = todayStr();
  const out: BillInstance[] = [];
  for (const bill of bills) {
    if (!bill.active) continue;
    const assigned = assignTransactions(bill, txs, accById);
    const created = dayNum(bill.created_at);
    for (const period of neighborPeriods(bill, today)) {
      const inst = buildInstance(bill, period, assigned, payments);
      // Ignora vencimentos de muito antes do cadastro da conta.
      if (dayNum(inst.dueDate) < created - 35) continue;
      if (inst.status === "OVERDUE" || inst.status === "SOON") out.push(inst);
    }
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function describeDue(i: BillInstance): string {
  if (i.status === "PAID") return "Paga";
  if (i.daysToDue < 0) {
    const n = -i.daysToDue;
    return `Atrasada há ${n} ${n === 1 ? "dia" : "dias"}`;
  }
  if (i.daysToDue === 0) return "Vence hoje";
  if (i.daysToDue === 1) return "Vence amanhã";
  return `Vence em ${i.daysToDue} dias`;
}

/** Converte "1.250,50", "250" ou "R$ 80,5" em número. */
export function parseMoney(s: string): number | null {
  const clean = s.replace(/[^\d,.-]/g, "");
  if (!clean) return null;
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}
