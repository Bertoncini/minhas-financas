import { useState } from "react";
import { View } from "react-native";
import { Alert } from "../lib/dialog";
import { authRedirectUrl, supabase } from "../lib/supabase";
import { Button, Input, Title } from "../ui";

export function AuthScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(mode: "in" | "up") {
    setBusy(true);
    const { data, error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: authRedirectUrl() } });
    setBusy(false);
    if (error) return Alert.alert("Erro", error.message);
    if (mode === "up" && !data.session) Alert.alert("Confirme seu e-mail", "Enviamos um link de confirmação.");
  }

  return (
    <View style={{ padding: 24, flex: 1, justifyContent: "center" }}>
      <Title>Minhas Finanças</Title>
      <Input placeholder="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Input placeholder="Senha" value={password} onChangeText={setPassword} secureTextEntry />
      <Button title="Entrar" onPress={() => run("in")} disabled={busy || !email || !password} />
      <Button title="Criar conta" onPress={() => run("up")} disabled={busy || !email || password.length < 6} secondary />
    </View>
  );
}
