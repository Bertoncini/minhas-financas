import { adminClient, json, pluggyApiKey } from "../_shared/pluggy.ts";
import { fetchItem, syncItem } from "../_shared/sync.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

// Endpoint público chamado pelo Pluggy. Não usa JWT do Supabase: a autenticação é
// o segredo no header X-Webhook-Secret e, se configurado, a assinatura X-Pluggy-Signature.
// Regras do Pluggy: responder 2xx em até 10 s e processar depois; 5xx para falhas temporárias.

const encoder = new TextEncoder();

function safeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function validSignature(header: string, rawBody: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t)) return false;
  if (Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(`${t}.${rawBody}`));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return safeEqual(hex, parts.v1);
}

interface WebhookPayload {
  event?: string;
  eventId?: string;
  clientId?: string;
  itemId?: string;
  transactionIds?: string[];
}

const SYNC_EVENTS = new Set(["item/created", "item/updated", "transactions/created", "transactions/updated"]);
// Evita sincronizar várias vezes seguidas (um item gera vários eventos por conta).
const DEBOUNCE_MS = 60_000;

async function handle(p: WebhookPayload) {
  const admin = adminClient();
  const event = p.event ?? "";

  if (event === "transactions/deleted" && p.transactionIds?.length) {
    const { error } = await admin.from("transactions").delete().in("pluggy_id", p.transactionIds);
    if (error) throw error;
    return;
  }

  if (!p.itemId) return;

  if (event === "item/deleted") {
    const { error } = await admin.from("pluggy_items").delete().eq("item_id", p.itemId);
    if (error) throw error;
    return;
  }

  if (!SYNC_EVENTS.has(event) && event !== "item/error") return;

  const apiKey = await pluggyApiKey();
  // Trata o evento só como sinal: lê o estado atual direto na API.
  const item = await fetchItem(apiKey, p.itemId);

  if (event === "item/error") {
    await admin.from("pluggy_items").update({ status: item.status }).eq("item_id", p.itemId);
    return;
  }

  const userId = item.clientUserId;
  if (!userId) return;
  const { data: member } = await admin
    .from("household_members")
    .select("household_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) return;

  if (event.startsWith("transactions/")) {
    const { data: existing } = await admin
      .from("pluggy_items")
      .select("last_synced_at")
      .eq("item_id", p.itemId)
      .maybeSingle();
    if (existing?.last_synced_at && Date.now() - new Date(existing.last_synced_at).getTime() < DEBOUNCE_MS) return;
  }

  await syncItem(admin, apiKey, userId, member.household_id, item);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const secret = Deno.env.get("PLUGGY_WEBHOOK_SECRET");
  if (!secret) return json({ error: "webhook secret not configured" }, 500);
  if (!safeEqual(req.headers.get("x-webhook-secret") ?? "", secret)) return json({ error: "unauthorized" }, 401);

  const raw = await req.text();

  const signingSecret = Deno.env.get("PLUGGY_SIGNING_SECRET");
  if (signingSecret) {
    const sig = req.headers.get("x-pluggy-signature") ?? "";
    if (!(await validSignature(sig, raw, signingSecret))) return json({ error: "invalid signature" }, 401);
  }

  let payload: WebhookPayload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const ownClientId = Deno.env.get("PLUGGY_CLIENT_ID");
  if (payload.clientId && ownClientId && payload.clientId !== ownClientId) return json({ ok: true, ignored: true });

  // Responde logo e processa em segundo plano.
  EdgeRuntime.waitUntil(
    handle(payload).catch((e) => console.error("webhook failed", payload.event, payload.eventId, e)),
  );
  return json({ ok: true });
});
