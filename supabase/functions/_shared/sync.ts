import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError, pluggyGet } from "./pluggy.ts";

interface PluggyItem {
  id: string;
  status: string;
  clientUserId?: string | null;
  connector?: { name?: string };
}
interface PluggyAccount {
  id: string;
  type: string;
  subtype?: string;
  name: string;
  marketingName?: string;
  balance?: number;
  currencyCode?: string;
  creditData?: {
    creditLimit?: number | null;
    availableCreditLimit?: number | null;
    balanceCloseDate?: string | null;
    balanceDueDate?: string | null;
  } | null;
}
interface PluggyTransaction {
  id: string;
  description?: string;
  amount: number;
  type: string;
  date: string;
  category?: string;
  categoryTranslated?: string;
  status?: string;
  currencyCode?: string | null;
  amountInAccountCurrency?: number | null;
  creditCardMetadata?: {
    billForecastDate?: string | null;
    billId?: string | null;
    installmentNumber?: number | null;
    totalInstallments?: number | null;
    purchaseDate?: string | null;
  } | null;
}
interface Page<T> {
  results: T[];
  totalPages?: number;
}
interface PluggyBill {
  id: string;
  dueDate: string;
  billClosingDate?: string | null;
  totalAmount?: number | null;
  minimumPaymentAmount?: number | null;
}
interface CursorPage<T> {
  results: T[];
  next: string | null;
}


/** Aceita só "YYYY-MM" (ou uma data que comece assim). */
function validMonth(v: string | null | undefined): string | null {
  const m = v ? String(v).slice(0, 7) : "";
  return /^\d{4}-\d{2}$/.test(m) ? m : null;
}

/**
 * Grava as faturas do cartão (vencimento e fechamento). Uma falha aqui não interrompe a
 * sincronização: as transações continuam sendo gravadas e o app usa a estimativa.
 */
async function syncBills(
  admin: SupabaseClient,
  apiKey: string,
  userId: string,
  householdId: string,
  pluggyAccountId: string,
  accountId: string,
) {
  try {
    let page = 1;
    let totalPages = 1;
    do {
      const res = await pluggyGet<Page<PluggyBill>>(
        apiKey,
        `/bills?accountId=${encodeURIComponent(pluggyAccountId)}&page=${page}&pageSize=100`,
      );
      totalPages = res.totalPages ?? 1;
      const rows = res.results
        .filter((b) => b.dueDate)
        .map((b) => ({
          household_id: householdId,
          owner_id: userId,
          account_id: accountId,
          pluggy_id: b.id,
          due_date: String(b.dueDate).slice(0, 10),
          closing_date: b.billClosingDate ? String(b.billClosingDate).slice(0, 10) : null,
          total_amount: b.totalAmount ?? null,
          minimum_payment: b.minimumPaymentAmount ?? null,
          updated_at: new Date().toISOString(),
        }));
      console.log("bills", pluggyAccountId, "page", page, "of", totalPages, "results", res.results.length);
      if (rows.length) {
        const { error } = await admin.from("card_bills").upsert(rows, { onConflict: "pluggy_id" });
        if (error) throw error;
      }
      page++;
    } while (page <= totalPages);
  } catch (e) {
    console.error("bills sync failed", pluggyAccountId, e);
  }
}

export async function fetchItem(apiKey: string, itemId: string): Promise<PluggyItem> {
  return await pluggyGet<PluggyItem>(apiKey, `/items/${encodeURIComponent(itemId)}`);
}

/**
 * Grava item, contas e transações. Idempotente (upsert).
 * Período: os últimos `days` dias, ou desde 1º de janeiro do ano atual quando `days` não é informado.
 * O chamador garante que `userId` é o dono do item. Retorna o número de transações gravadas.
 */
export async function syncItem(
  admin: SupabaseClient,
  apiKey: string,
  userId: string,
  householdId: string,
  item: PluggyItem,
  days?: number,
): Promise<number> {
  const itemId = item.id;

  const { data: existing } = await admin
    .from("pluggy_items")
    .select("id, owner_id")
    .eq("item_id", itemId)
    .maybeSingle();
  if (existing && existing.owner_id !== userId) throw new HttpError(403, "item owned by another user");

  const { data: row, error: itemErr } = await admin
    .from("pluggy_items")
    .upsert({
      household_id: householdId,
      owner_id: userId,
      item_id: itemId,
      connector_name: item.connector?.name ?? null,
      status: item.status,
      last_synced_at: new Date().toISOString(),
    }, { onConflict: "item_id" })
    .select("id")
    .single();
  if (itemErr) throw itemErr;

  const accounts = await pluggyGet<Page<PluggyAccount>>(
    apiKey,
    `/accounts?itemId=${encodeURIComponent(itemId)}`,
  );
  // Padrão: desde 1º de janeiro do ano atual (o Pluggy guarda até cerca de 12 meses).
  // Com `days`, só os últimos dias: mais rápido para o dia a dia.
  const from = days
    ? new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10)
    : `${new Date().getUTCFullYear()}-01-01`;
  let txCount = 0;

  for (const acc of accounts.results) {
    const { data: accRow, error: accErr } = await admin
      .from("accounts")
      .upsert({
        household_id: householdId,
        owner_id: userId,
        pluggy_item_id: row.id,
        pluggy_id: acc.id,
        type: acc.type,
        subtype: acc.subtype ?? null,
        name: acc.marketingName ?? acc.name,
        balance: acc.balance ?? null,
        currency: acc.currencyCode ?? "BRL",
        credit_limit: acc.creditData?.creditLimit ?? null,
        available_credit: acc.creditData?.availableCreditLimit ?? null,
        due_date: acc.creditData?.balanceDueDate?.slice(0, 10) ?? null,
        close_date: acc.creditData?.balanceCloseDate?.slice(0, 10) ?? null,
      }, { onConflict: "pluggy_id" })
      .select("id")
      .single();
    if (accErr) throw accErr;

    if (acc.type === "CREDIT") await syncBills(admin, apiKey, userId, householdId, acc.id, accRow.id);

    // GET /transactions foi descontinuado (410). Usa o endpoint v2 com cursor.
    let after: string | null = null;
    do {
      const res: CursorPage<PluggyTransaction> = await pluggyGet(
        apiKey,
        `/v2/transactions?accountId=${acc.id}&dateFrom=${from}` +
          (after ? `&after=${encodeURIComponent(after)}` : ""),
      );
      after = res.next ? new URL(res.next, "https://api.pluggy.ai").searchParams.get("after") : null;
      const rows = res.results.map((t) => ({
        household_id: householdId,
        owner_id: userId,
        account_id: accRow.id,
        pluggy_id: t.id,
        description: t.description ?? null,
        amount: t.amount,
        type: t.type,
        date: t.date,
        category: t.categoryTranslated ?? t.category ?? null,
        status: t.status ?? null,
        currency_code: t.currencyCode ?? null,
        amount_in_account_currency: t.amountInAccountCurrency ?? null,
        bill_month: validMonth(t.creditCardMetadata?.billForecastDate),
        bill_id: t.creditCardMetadata?.billId ?? null,
        installment_number: t.creditCardMetadata?.installmentNumber ?? null,
        total_installments: t.creditCardMetadata?.totalInstallments ?? null,
        purchase_date: t.creditCardMetadata?.purchaseDate ? String(t.creditCardMetadata.purchaseDate).slice(0, 10) : null,
      }));
      if (rows.length) {
        const { error } = await admin.from("transactions").upsert(rows, { onConflict: "pluggy_id" });
        if (error) throw error;
        txCount += rows.length;
      }
    } while (after);
  }
  return txCount;
}
