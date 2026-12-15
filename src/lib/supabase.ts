import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

export const supabase = createClient(url ?? "http://localhost", anonKey ?? "missing", {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Na web, o link de confirmação de e-mail volta com a sessão no endereço: entra direto.
    detectSessionInUrl: Platform.OS === "web",
  },
});

/**
 * Endereço para onde o link do e-mail de confirmação leva.
 * Web: a própria PWA. Celular: o endereço público da PWA (EXPO_PUBLIC_SITE_URL), já que o link
 * abre no navegador. Sem ele, o Supabase usa o "Site URL" configurado no painel.
 */
export function authRedirectUrl(): string | undefined {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.location.origin + window.location.pathname;
  }
  return process.env.EXPO_PUBLIC_SITE_URL || undefined;
}

export interface Account {
  id: string;
  owner_id: string;
  pluggy_item_id: string;
  name: string;
  original_name?: string;
  type: string; // BANK | CREDIT
  subtype: string | null;
  balance: number | null;
  credit_limit: number | null;
  available_credit: number | null;
  due_date: string | null;
  close_date: string | null;
}

export interface Transaction {
  id: string;
  owner_id: string;
  account_id: string;
  description: string | null;
  amount: number;
  type: string;
  date: string;
  /** Categoria efetiva (alteração manual, regra ou a original do Pluggy). */
  category: string | null;
  /** Categoria que veio do Pluggy. */
  category_original?: string | null;
  /** Alteração manual desta transação. */
  category_override?: string | null;
  /** true quando a categoria veio de alteração manual ou de regra (não da tradução). */
  category_edited?: boolean;
  /** Moeda da compra (ex.: USD). Vazio ou BRL = reais. */
  currency_code?: string | null;
  /** Valor convertido para a moeda da conta, quando o banco informa. */
  amount_in_account_currency?: number | null;
  /** Preenchidos pelo app quando a compra foi em outra moeda. */
  original_amount?: number;
  original_currency?: string;
  /** true quando a compra é em outra moeda e o banco não enviou o valor em reais. */
  unconverted?: boolean;
  /** Cartão: fatura (YYYY-MM) e parcela, quando o banco envia. */
  bill_month?: string | null;
  bill_id?: string | null;
  installment_number?: number | null;
  total_installments?: number | null;
  purchase_date?: string | null;
  /** Preenchidos pelo app: mês em que a transação aparece e fatura usada (do banco ou estimada). */
  month_key?: string;
  bill_month_effective?: string;
  bill_estimated?: boolean;
}

export interface CardBill {
  pluggy_id: string;
  account_id: string;
  due_date: string; // YYYY-MM-DD
  closing_date: string | null;
}

export interface CategoryRule {
  id: string;
  household_id: string;
  /** DESCRIPTION: descrição começa com o trecho. CATEGORY: categoria do banco é igual ao valor. */
  match_field: "DESCRIPTION" | "CATEGORY";
  pattern: string;
  category: string;
}

export interface Member {
  user_id: string;
  display_name: string;
}

const PAGE_SIZE = 1000;

/** Lê todas as transações do grupo, página por página. */
export async function fetchAllTransactions(): Promise<Transaction[]> {
  const out: Transaction[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, owner_id, account_id, description, amount, type, date, category, category_override, currency_code, amount_in_account_currency, bill_month, bill_id, installment_number, total_installments, purchase_date")
      .order("date", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return out;
}
