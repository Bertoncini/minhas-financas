import { isHidden, MASK } from "./privacyState";
import { Account, CategoryRule, Transaction } from "./supabase";

/** Maiúsculas e sem acento, para comparar trechos de descrição. */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();

/** Regra mais específica (maior trecho) que casa com o início da descrição. */
export function matchRule(description: string | null, rules: CategoryRule[]): CategoryRule | undefined {
  if (!description) return undefined;
  const d = norm(description);
  let best: CategoryRule | undefined;
  for (const r of rules) {
    const p = norm(r.pattern);
    if (p && d.startsWith(p) && (!best || p.length > norm(best.pattern).length)) best = r;
  }
  return best;
}

/**
 * Compras em outra moeda: usa o valor em reais (amount_in_account_currency) em todos os cálculos
 * e guarda o original para exibir. Sem valor convertido, mantém o original e marca como não convertido.
 */
export function normalizeCurrency(t: Transaction): Transaction {
  const code = (t.currency_code ?? "BRL").toUpperCase();
  if (code === "BRL") return t;
  const conv = t.amount_in_account_currency;
  if (conv == null) return { ...t, original_amount: t.amount, original_currency: code, unconverted: true };
  const sign = t.amount < 0 ? -1 : 1;
  return { ...t, amount: sign * Math.abs(conv), original_amount: t.amount, original_currency: code };
}

/** Prioridade: alteração da transação, regra, categoria do Pluggy. */
export function applyCategories(txs: Transaction[], rules: CategoryRule[]): Transaction[] {
  return txs.map(normalizeCurrency).map((t) => ({
    ...t,
    category_original: t.category,
    category: t.category_override ?? matchRule(t.description, rules)?.category ?? t.category,
  }));
}

/** Sugestão de trecho: descrição sem parcela ou números no final. */
export function suggestPattern(description: string | null): string {
  return (description ?? "").replace(/\s*\d+\s*\/\s*\d+.*$/, "").replace(/[\s\d*#-]+$/, "").trim();
}

export type Scope = "ALL" | string; // "ALL" ou id do usuário

const NON_SPENDING = /credit card payment|pagamento de cart|pagamento da fatura|transfer.*same|transfer[êe]ncia entre/i;

/**
 * Cartão: compra vem com valor positivo. Conta: saída vem como DEBIT.
 * Pagamento de fatura fica de fora para não contar duas vezes.
 */
export function isExpense(t: Transaction, acc?: Account): boolean {
  const original = t.category_original ?? t.category;
  if (original && NON_SPENDING.test(original)) return false;
  if (acc?.type === "CREDIT") return t.amount > 0;
  return t.type === "DEBIT";
}

export function isIncome(t: Transaction, acc?: Account): boolean {
  if (acc?.type === "CREDIT") return false;
  const original = t.category_original ?? t.category;
  if (original && NON_SPENDING.test(original)) return false;
  return t.type === "CREDIT";
}

// Datas do Pluggy vêm à meia-noite UTC; usar a parte da data evita deslocar o dia.
export const dayKey = (t: Transaction) => t.date.slice(0, 10);
export const monthKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
}

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
export const shortMonth = (key: string) => MONTHS[Number(key.split("-")[1]) - 1].slice(0, 3);

export const brl = (n: number) =>
  isHidden() ? `R$ ${MASK}` : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Formata em qualquer moeda (ex.: US$ 41,76), respeitando o modo de valores escondidos. */
export function money(n: number, currency: string): string {
  let symbol = currency;
  try {
    const parts = new Intl.NumberFormat("pt-BR", { style: "currency", currency }).formatToParts(0);
    symbol = parts.find((p) => p.type === "currency")?.value ?? currency;
    if (isHidden()) return `${symbol} ${MASK}`;
    return n.toLocaleString("pt-BR", { style: "currency", currency });
  } catch {
    return isHidden() ? `${symbol} ${MASK}` : `${currency} ${n.toFixed(2).replace(".", ",")}`;
  }
}

export const brlShort = (n: number) =>
  Math.abs(n) >= 1000 ? `R$ ${(n / 1000).toFixed(1).replace(".", ",")} mil` : brl(n);

export function daysInMonth(key: string): number {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** Dia da semana (0 = domingo) do primeiro dia do mês. */
export function firstWeekday(key: string): number {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).getDay();
}
