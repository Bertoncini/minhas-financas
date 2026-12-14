import { useMemo, useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { Alert } from "../lib/dialog";
import { translateCategory } from "../lib/categoryNames";
import { ruleMatches } from "../lib/finance";
import { CategoryRule, supabase, Transaction } from "../lib/supabase";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";
import { Button, Card, Input } from "../ui";

interface Props {
  visible: boolean;
  rules: CategoryRule[];
  transactions: Transaction[];
  onClose: () => void;
  onChanged: () => void;
}

export function CategoryRulesScreen({ visible, rules, transactions, onClose, onChanged }: Props) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<string | null>(null);
  const [pattern, setPattern] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const r: Record<string, number> = {};
    for (const rule of rules) r[rule.id] = transactions.filter((t) => ruleMatches(rule, t)).length;
    return r;
  }, [rules, transactions]);

  function startEdit(r: CategoryRule) {
    setEditing(r.id);
    setPattern(r.pattern);
    setCategory(r.category);
  }

  async function save(id: string) {
    setBusy(true);
    const { error } = await supabase
      .from("category_rules")
      .update({ pattern: pattern.trim(), category: category.trim() })
      .eq("id", id);
    setBusy(false);
    if (error) {
      if (error.code === "23505") return Alert.alert("Regra já existe", "Outra regra do mesmo tipo já usa esse valor.");
      return Alert.alert("Erro", error.message);
    }
    setEditing(null);
    onChanged();
  }

  function remove(r: CategoryRule) {
    const what = r.match_field === "CATEGORY" ? `da categoria "${translateCategory(r.pattern)}"` : `que começam com "${r.pattern}"`;
    Alert.alert("Remover regra", `As transações ${what} voltam à categoria anterior.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("category_rules").delete().eq("id", r.id);
          if (error) return Alert.alert("Erro", error.message);
          onChanged();
        },
      },
    ]);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: Math.max(insets.top, 24) }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700", marginBottom: 4 }}>Regras de categoria</Text>
          <Text style={{ color: colors.muted, marginBottom: 12 }}>
            Regras por descrição valem antes das regras por categoria do banco. Crie regras tocando numa transação.
          </Text>

          {rules.length === 0 && <Text style={{ color: colors.muted }}>Nenhuma regra criada.</Text>}

          {rules.map((r) => (
            <Card key={r.id} style={{ marginBottom: 10 }}>
              {editing === r.id ? (
                <>
                  {r.match_field === "CATEGORY" ? (
                    <Text style={{ color: colors.muted, marginBottom: 4 }}>Categoria do banco: {translateCategory(r.pattern)}</Text>
                  ) : (
                    <Input value={pattern} onChangeText={setPattern} placeholder="Trecho" autoCapitalize="characters" />
                  )}
                  <Input value={category} onChangeText={setCategory} placeholder="Categoria" autoCapitalize="sentences" />
                  <Button title="Salvar" onPress={() => save(r.id)} disabled={busy || !pattern.trim() || !category.trim()} />
                  <Button title="Cancelar" onPress={() => setEditing(null)} secondary />
                </>
              ) : (
                <>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {r.match_field === "CATEGORY" ? "Categoria do banco" : "Descrição começa com"}
                  </Text>
                  <Text style={{ color: colors.text, fontWeight: "700" }}>
                    {r.match_field === "CATEGORY" ? translateCategory(r.pattern) : r.pattern}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>Categoria</Text>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>{r.category}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>
                    {counts[r.id] ?? 0} {(counts[r.id] ?? 0) === 1 ? "transação" : "transações"} hoje
                  </Text>
                  <View style={{ flexDirection: "row", marginTop: 4 }}>
                    <View style={{ flex: 1, marginRight: 6 }}><Button title="Editar" onPress={() => startEdit(r)} secondary /></View>
                    <View style={{ flex: 1, marginLeft: 6 }}><Button title="Remover" onPress={() => remove(r)} secondary /></View>
                  </View>
                </>
              )}
            </Card>
          ))}

          <Button title="Fechar" onPress={onClose} />
        </ScrollView>
      </View>
    </Modal>
  );
}
