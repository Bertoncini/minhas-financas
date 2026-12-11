import { Account } from "./supabase";

export interface PluggyItemRow {
  id: string;
  /** id do item no Pluggy (usado para sincronizar). */
  item_id: string;
  owner_id: string;
  connector_name: string | null;
  display_name: string | null;
  status: string | null;
  last_synced_at: string | null;
}

const SUBTYPE: Record<string, string> = {
  CHECKING_ACCOUNT: "Conta corrente",
  SAVINGS_ACCOUNT: "Poupança",
  CREDIT_CARD: "Cartão",
};

function titleCase(s: string): string {
  if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

/** "Nu Pagamentos S.A. - Instituição de Pagamento (Conta Pré-paga)" vira "Nubank"; "C6 BANK" vira "C6 Bank". */
export function cleanInstitution(raw: string): string {
  if (/nu pagamentos|nubank/i.test(raw)) return "Nubank";
  const first = raw.split(" - ")[0].replace(/\(.*?\)/g, "").replace(/\bS\.?\s?A\.?\b/gi, "").replace(/\s+/g, " ").trim();
  return titleCase(first || raw);
}

/** Nome da instituição de um item: usa a conta bancária (o nome do banco) como pista. */
export function guessInstitution(accounts: Account[], fallback: string | null): string {
  const bank = accounts.find((a) => a.type === "BANK");
  if (bank) return cleanInstitution(bank.name);
  const any = accounts[0];
  if (any) return cleanInstitution(any.name);
  return fallback ?? "Banco";
}

export function itemLabel(item: PluggyItemRow, accounts: Account[]): string {
  return item.display_name ?? guessInstitution(accounts, item.connector_name);
}

/** Nome mostrado de uma conta: instituição + tipo (+ nome do cartão). */
export function accountLabel(a: Account, institution: string): string {
  const kind = (a.subtype && SUBTYPE[a.subtype]) ?? (a.type === "CREDIT" ? "Cartão" : "Conta");
  if (a.type === "CREDIT") {
    const card = cleanInstitution(a.name);
    return card && card.toLowerCase() !== institution.toLowerCase() ? `${institution} · ${kind} ${card}` : `${institution} · ${kind}`;
  }
  return `${institution} · ${kind}`;
}

/** Troca `name` das contas pelo rótulo legível; guarda o original em `original_name`. */
export function labelAccounts(accounts: Account[], items: PluggyItemRow[]): Account[] {
  const byItem = new Map<string, Account[]>();
  for (const a of accounts) byItem.set(a.pluggy_item_id, [...(byItem.get(a.pluggy_item_id) ?? []), a]);
  const institution = new Map(items.map((i) => [i.id, itemLabel(i, byItem.get(i.id) ?? [])]));
  return accounts.map((a) => ({
    ...a,
    original_name: a.name,
    name: accountLabel(a, institution.get(a.pluggy_item_id) ?? "Banco"),
  }));
}
