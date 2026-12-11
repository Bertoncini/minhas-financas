import { useState } from "react";
import { View } from "react-native";
import { Alert } from "../lib/dialog";
import { supabase } from "../lib/supabase";
import { Button, Input, Label, Title } from "../ui";

export function HouseholdScreen({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [groupName, setGroupName] = useState("Nossa casa");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const { error } = await supabase.rpc("create_household", { p_name: groupName, p_display_name: name });
    setBusy(false);
    if (error) return Alert.alert("Erro", error.message);
    onDone();
  }

  async function join() {
    setBusy(true);
    const { error } = await supabase.rpc("join_household", { p_code: code, p_display_name: name });
    setBusy(false);
    if (error) return Alert.alert("Erro", error.message);
    onDone();
  }

  return (
    <View style={{ padding: 24, flex: 1, justifyContent: "center" }}>
      <Title>Configurar grupo</Title>
      <Input placeholder="Seu nome" value={name} onChangeText={setName} autoCapitalize="words" />

      <Label>Primeira pessoa: criar grupo</Label>
      <Input placeholder="Nome do grupo" value={groupName} onChangeText={setGroupName} autoCapitalize="sentences" />
      <Button title="Criar grupo" onPress={create} disabled={busy || !name || !groupName} />

      <Label>Segunda pessoa: entrar com código</Label>
      <Input placeholder="Código de convite" value={code} onChangeText={setCode} autoCapitalize="characters" />
      <Button title="Entrar no grupo" onPress={join} disabled={busy || !name || !code} secondary />
    </View>
  );
}
