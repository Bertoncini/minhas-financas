import {
  adminClient,
  corsHeaders,
  errorResponse,
  HttpError,
  json,
  pluggyApiKey,
  requireUser,
} from "../_shared/pluggy.ts";
import { fetchItem, syncItem } from "../_shared/sync.ts";

// Body: { itemId?: string, days?: number }. Sem itemId, sincroniza todos os itens do usuário.
// Sem days, busca desde 1º de janeiro; com days (1 a 366), só os últimos dias.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const admin = adminClient();

    const { data: member } = await admin
      .from("household_members")
      .select("household_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!member) throw new HttpError(403, "user has no household");
    const householdId: string = member.household_id;

    let days: number | undefined;
    if (body.days !== undefined) {
      if (!Number.isInteger(body.days) || body.days < 1 || body.days > 366) throw new HttpError(400, "days must be an integer from 1 to 366");
      days = body.days;
    }

    const apiKey = await pluggyApiKey();

    let itemIds: string[];
    if (typeof body.itemId === "string") {
      itemIds = [body.itemId];
    } else {
      const { data } = await admin.from("pluggy_items").select("item_id").eq("owner_id", user.id);
      itemIds = (data ?? []).map((r) => r.item_id);
    }

    let txCount = 0;
    for (const itemId of itemIds) {
      const item = await fetchItem(apiKey, itemId);
      // O item precisa ter sido criado com o connect token deste usuário.
      if (item.clientUserId !== user.id) throw new HttpError(403, "item does not belong to user");
      txCount += await syncItem(admin, apiKey, user.id, householdId, item, days);
    }

    return json({ ok: true, items: itemIds.length, transactions: txCount });
  } catch (e) {
    return errorResponse(e);
  }
});
