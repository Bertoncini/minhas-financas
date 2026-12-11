import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

export const supabase = createClient(url ?? "http://localhost", anonKey ?? "missing", {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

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
}

export interface CategoryRule {
  id: string;
  household_id: string;
  pattern: string;
  category: string;
}

export interface Member {
  user_id: string;
  display_name: string;
}
