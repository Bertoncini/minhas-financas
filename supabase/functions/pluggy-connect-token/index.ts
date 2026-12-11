import {
  corsHeaders,
  errorResponse,
  json,
  pluggyApiKey,
  pluggyPost,
  requireUser,
} from "../_shared/pluggy.ts";

// Gera o connect token usado pelo widget. clientUserId liga o item ao usuário.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const user = await requireUser(req);
    const apiKey = await pluggyApiKey();
    const { accessToken } = await pluggyPost<{ accessToken: string }>(apiKey, "/connect_token", {
      options: { clientUserId: user.id },
    });
    return json({ accessToken });
  } catch (e) {
    return errorResponse(e);
  }
});
