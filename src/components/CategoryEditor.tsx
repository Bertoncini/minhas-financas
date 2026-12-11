import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from "react-native";
import { Alert } from "../lib/dialog";
import { brl, money, norm, suggestPattern } from "../lib/finance";
import { CategoryRule, supabase, Transaction } from "../lib/supabase";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";
import { Button, Card, Chip, Input } from "../ui";

export const DEFAULT_CATEGORIES = [
  "Despesa fixa", "Assinaturas", "Mercado", "Restaurantes", "Transporte",
  "Saúde", "Lazer", "Educação", "Compras", "Outros",
];

interface Props {
  tx: Transaction | null;
  transactions: Transaction[];
  categories: string[];
  householdId: string;
  onClose: () => void;
  onChanged: () => void;
  onCreateBill: (tx: Transaction) => void;
}

export function CategoryEditor({ tx, transactions, categories, householdId, onClose, onChanged, onCreateBill }: Props) {
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState("");
  const [pattern, setPattern] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (tx) {
      setCategory(tx.category ?? "");
      setPattern(suggestPattern(tx.description));
    }
  }, [tx]);

  const matches = useMemo(() => {
    const p = norm(pattern);
    if (!p) return 0;
    return transactions.filter((t) => t.description && norm(t.description).startsWith(p)).length;
  }, [pattern, transactions]);

  if (!tx) return null;
  const cat = category.trim();

  async function run(action: () => PromiseLike<{ error: { message: string; code?: string } | null }>) {
    setBusy(true);
    const { error } = await action();
    setBusy(false);
    if (error) {
      if (error.code === "23505") return Alert.alert("Regra já existe", "Já existe uma regra com esse trecho. Edite em Bancos > Regras de categoria.");
      return Alert.alert("Erro", error.message);
    }
    onChanged();
    onClose();
  }

  const onlyThis = () => run(() => supabase.rpc("set_transaction_category", { p_tx: tx.id, p_category: cat }));
  const allSimilar = () =>
    run(() => supabase.from("category_rules").insert({ household_id: householdId, pattern: pattern.trim(), category: cat }));
  const resetThis = () => run(() => supabase.rpc("set_transaction_category", { p_tx: tx.id, p_category: "" }));

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", padding: 16, paddingBottom: 16 + insets.bottom }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Alterar categoria</Text>
            <Text style={{ color: colors.muted, marginTop: 4 }} numberOfLines={2}>
              {tx.description} · {tx.unconverted ? money(Math.abs(tx.amount), tx.original_currency!) : brl(Math.abs(tx.amount))}
              {tx.original_currency && !tx.unconverted ? ` (${money(Math.abs(tx.original_amount!), tx.original_currency)})` : ""}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 2, fontSize: 12 }}>
              Original: {tx.category_original ?? "sem categoria"}
            </Text>

            <Text style={{ color: colors.text, fontWeight: "600", marginTop: 16 }}>Nova categoria</Text>
            <Input placeholder="Escolha ou digite" value={category} onChangeText={setCategory} autoCapitalize="sentences" />
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {categories.map((c) => (
                <View key={c} style={{ marginBottom: 8 }}>
                  <Chip label={c} active={cat === c} onPress={() => setCategory(c)} />
                </View>
              ))}
            </View>

            <Button title="Só esta transação" onPress={onlyThis} disabled={busy || !cat} />

            <Card style={{ marginTop: 12 }}>
              <Text style={{ color: colors.text, fontWeight: "600" }}>Todas parecidas (passadas e futuras)</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                Vale para descrições que começam com o trecho abaixo.
              </Text>
              <Input placeholder="Trecho da descrição" value={pattern} onChangeText={setPattern} autoCapitalize="characters" />
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {matches} {matches === 1 ? "transação corresponde" : "transações correspondem"} hoje.
              </Text>
              <Button title="Aplicar a todas" onPress={allSimilar} disabled={busy || !cat || !pattern.trim()} secondary />
            </Card>

            {tx.category_override ? (
              <Button title="Remover alteração desta transação" onPress={resetThis} disabled={busy} secondary />
            ) : null}
            <Button title="Criar conta fixa a partir desta" onPress={() => { onClose(); onCreateBill(tx); }} secondary />
            <Button title="Cancelar" onPress={onClose} secondary />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
