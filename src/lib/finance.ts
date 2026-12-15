import { translateCategory } from "./categoryNames";
import { isHidden, MASK } from "./privacyState";
import { Account, CategoryRule, Transaction } from "./supabase";

/** Maiúsculas e sem acento, para comparar trechos de descrição. */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();

/** Regra por descrição mais específica (maior trecho) que casa com o início da descrição. */
export function matchRule(description: string | null, rules: CategoryRule[]): CategoryRule | undefined {
  if (!description) return undefined;
  const d = norm(description);
  let best: CategoryRule | undefined;
  for (const r of rules) {
    if (r.match_field === "CATEGORY") continue;
    const p = norm(r.pattern);
    if (p && d.startsWith(p) && (!best || p.length > norm(best.pattern).length)) best = r;
  }
  return best;
}

/** A regra vale para esta transação? (categoria do banco = category_original, ou category antes de aplicar) */
export function ruleMatches(r: CategoryRule, t: Transaction): boolean {
  if (r.match_field === "CATEGORY") {
    const bank = t.category_original !== undefined ? t.category_original : t.category;
    return !!bank && norm(bank) === norm(r.pattern);
  }
  const p = norm(r.pattern);
  return !!p && !!t.description && norm(t.description).startsWith(p);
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

/**
 * Prioridade: alteração da transação, regra por descrição, regra por categoria do banco,
 * categoria do banco traduzida. category_original guarda a categoria do banco como veio (inglês).
 */
export function applyCategories(txs: Transaction[], rules: CategoryRule[]): Transaction[] {
  const byBankCategory = new Map(
    rules.filter((r) => r.match_field === "CATEGORY").map((r) => [norm(r.pattern), r.category]),
  );
  return txs.map(normalizeCurrency).map((t) => {
    const custom =
      t.category_override ??
      matchRule(t.description, rules)?.category ??
      (t.category ? byBankCategory.get(norm(t.category)) : undefined);
    return { ...t, category_original: t.category, category_edited: custom != null, category: custom ?? translateCategory(t.category) };
  });
}

/** Sugestão de trecho: descrição sem parcela ou números no final. */
export function suggestPattern(description: string | null): string {
  return (description ?? "").replace(/\s*\d+\s*\/\s*\d+.*$/, "").replace(/[\s\d*#-]+$/, "").trim();
}

export type Scope = "ALL" | string; // "ALL" ou id do usuário

// Não são gasto nem receita: pagamento da fatura (já contada no cartão) e transferência entre contas próprias.
const NON_SPENDING = /credit card payment|same person transfer|pagamento de cart|pagamento da fatura|transfer[êe]ncia entre/i;

// Mesma ideia para categorias definidas no app (comparadas sem acento, em maiúsculas).
// Ex.: "Transferência entre contas próprias", "Pagamento de fatura", "Cartão Crédito Pagamento".
const NON_FLOW_CUSTOM = /(PAGAMENTO|PGTO).*(FATURA|CARTAO)|CARTAO.*PAGAMENTO|ENTRE CONTAS|CONTAS PROPRIAS/;

/** Categoria Salário (definida no app ou "Salary" do banco, que é traduzida). */
export const isSalary = (t: Transaction) => !!t.category && norm(t.category).startsWith("SALARIO");

/**
 * Fora de gastos e entradas: pagamento de fatura (já contada no cartão) e transferência entre contas
 * próprias. Vale a categoria original do banco e também a definida no app. Salário sempre conta.
 */
function outsideFlow(t: Transaction): boolean {
  if (isSalary(t)) return false;
  if (t.category_edited && t.category && NON_FLOW_CUSTOM.test(norm(t.category))) return true;
  const original = t.category_original ?? t.category;
  return !!original && NON_SPENDING.test(original);
}

/** Cartão: compra vem com valor positivo. Conta: saída vem como DEBIT. */
export function isExpense(t: Transaction, acc?: Account): boolean {
  if (outsideFlow(t)) return false;
  if (acc?.type === "CREDIT") return t.amount > 0;
  return t.type === "DEBIT";
}

export function isIncome(t: Transaction, acc?: Account): boolean {
  if (acc?.type === "CREDIT") return false;
  if (outsideFlow(t)) return false;
  return t.type === "CREDIT";
}

/** Mês em que a transação aparece (fatura para cartão, quando escolhido). */
export const txMonth = (t: Transaction) => t.month_key ?? t.date.slice(0, 7);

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
