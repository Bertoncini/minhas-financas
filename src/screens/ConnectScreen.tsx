import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Alert } from "../lib/dialog";
import * as Clipboard from "expo-clipboard";
import { brl } from "../lib/finance";
import { PluggyItemRow } from "../lib/labels";
import { Account, supabase } from "../lib/supabase";
import { colors } from "../theme";
import { PluggyWidget } from "../components/PluggyWidget";
import { Button, Card, Input } from "../ui";
import { EyeToggle } from "../components/EyeToggle";

export function ConnectScreen({ userId, memberNames, inviteCode, items, itemLabels, accounts, onSynced, onOpenRules }: {
  userId: string;
  memberNames: Record<string, string>;
  inviteCode: string;
  items: PluggyItemRow[];
  itemLabels: Record<string, string>;
  accounts: Account[];
  onSynced: () => void;
  onOpenRules: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncingItem, setSyncingItem] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  async function openConnect() {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("pluggy-connect-token");
    setBusy(false);
    if (error || !data?.accessToken) return Alert.alert("Erro", "Não foi possível iniciar a conexão.");
    setToken(data.accessToken);
  }

  /** days ausente = desde 1º de janeiro. */
  async function sync(itemId?: string, days?: number) {
    setBusy(true);
    setSyncingItem(`${itemId ?? "ALL"}:${days ?? "ano"}`);
    const body: { itemId?: string; days?: number } = {};
    if (itemId) body.itemId = itemId;
    if (days) body.days = days;
    const { error } = await supabase.functions.invoke("pluggy-sync", { body });
    setBusy(false);
    setSyncingItem(null);
    if (error) {
      let detail = error.message;
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.text === "function") {
        detail = await ctx.text().catch(() => detail);
      }
      return Alert.alert("Falha ao sincronizar", detail);
    }
    onSynced();
  }

  function remove(item: PluggyItemRow) {
    Alert.alert("Remover conexão", `Remover "${itemLabels[item.id]}" e suas transações do app?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("pluggy_items").delete().eq("id", item.id);
          if (error) return Alert.alert("Erro", error.message);
          onSynced();
        },
      },
    ]);
  }

  async function saveName(id: string) {
    const { error } = await supabase.rpc("rename_pluggy_item", { p_id: id, p_name: newName });
    if (error) return Alert.alert("Erro", error.message);
    setRenaming(null);
    onSynced();
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}>Bancos</Text>
        <EyeToggle />
      </View>

      <Card style={{ marginBottom: 12 }}>
        <Text style={{ color: colors.muted }}>Código de convite do grupo</Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: "700", marginVertical: 6 }}>{inviteCode}</Text>
        <Button title="Copiar código" onPress={() => Clipboard.setStringAsync(inviteCode)} secondary />
      </Card>

      <Button title="Conectar banco" onPress={openConnect} disabled={busy} />
      <Button
        title={syncingItem === "ALL:7" ? "Atualizando..." : "Atualizar últimos 7 dias"}
        onPress={() => sync(undefined, 7)}
        disabled={busy}
        secondary
      />
      <Button
        title={syncingItem === "ALL:ano" ? "Sincronizando..." : "Sincronizar tudo (desde 1º de janeiro)"}
        onPress={() => sync()}
        disabled={busy}
        secondary
      />
      <Button title="Regras de categoria" onPress={onOpenRules} secondary />

      {items.map((i) => {
        const mine = i.owner_id === userId;
        const itemAccounts = accounts.filter((a) => a.pluggy_item_id === i.id);
        return (
          <Card key={i.id} style={{ marginTop: 10 }}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>{itemLabels[i.id]}</Text>
            <Text style={{ color: colors.muted, marginTop: 2, fontSize: 12 }}>
              {memberNames[i.owner_id] ?? "?"} · {i.status}
              {i.last_synced_at ? ` · atualizado ${new Date(i.last_synced_at).toLocaleString("pt-BR")}` : ""}
            </Text>

            {itemAccounts.map((a) => (
              <View key={a.id} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
                <Text style={{ color: colors.text, flex: 1, paddingRight: 8 }} numberOfLines={1}>
                  {a.name.replace(`${itemLabels[i.id]} · `, "")}
                </Text>
                <Text style={{ color: colors.muted }}>{brl(Math.abs(a.balance ?? 0))}</Text>
              </View>
            ))}

            {mine && renaming === i.id ? (
              <>
                <Input value={newName} onChangeText={setNewName} placeholder="Nome (deixe vazio para automático)" autoCapitalize="words" />
                <Button title="Salvar nome" onPress={() => saveName(i.id)} />
                <Button title="Cancelar" onPress={() => setRenaming(null)} secondary />
              </>
            ) : mine ? (
              <>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 10 }}>Atualizar este banco</Text>
              <View style={{ flexDirection: "row" }}>
                <View style={{ flex: 1, marginRight: 6 }}>
                  <Button
                    title={syncingItem === `${i.item_id}:7` ? "Atualizando..." : "Últimos 7 dias"}
                    onPress={() => sync(i.item_id, 7)}
                    disabled={busy}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 6 }}>
                  <Button
                    title={syncingItem === `${i.item_id}:ano` ? "Atualizando..." : "Desde janeiro"}
                    onPress={() => sync(i.item_id)}
                    disabled={busy}
                    secondary
                  />
                </View>
              </View>
              <View style={{ flexDirection: "row" }}>
                <View style={{ flex: 1, marginRight: 6 }}>
                  <Button title="Renomear" onPress={() => { setRenaming(i.id); setNewName(i.display_name ?? itemLabels[i.id]); }} secondary />
                </View>
                <View style={{ flex: 1, marginLeft: 6 }}>
                  <Button title="Remover" onPress={() => remove(i)} secondary />
                </View>
              </View>
              </>
            ) : null}
          </Card>
        );
      })}

      <View style={{ marginTop: 24 }}>
        <Button title="Sair" onPress={() => supabase.auth.signOut()} secondary />
      </View>

      <PluggyWidget
        token={token}
        includeSandbox={process.env.EXPO_PUBLIC_PLUGGY_SANDBOX === "true"}
        onSuccess={async (itemId) => {
          setToken(null);
          await sync(itemId);
        }}
        onError={(message) => {
          setToken(null);
          Alert.alert("Erro na conexão", message);
        }}
        onClose={() => setToken(null)}
      />
    </ScrollView>
  );
}
