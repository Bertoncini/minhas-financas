import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from "react-native";
import { Alert } from "../lib/dialog";
import { Bill, parseMoney } from "../lib/bills";
import { shortMonth } from "../lib/finance";
import { supabase } from "../lib/supabase";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";
import { Button, Chip, Input } from "../ui";

export interface BillDraft {
  name?: string;
  pattern?: string;
  due_day?: number;
  expected_amount?: number | null;
}

export interface BillEditorState {
  bill: Bill | null; // null = nova conta
  draft?: BillDraft;
}

const MONTH_KEYS = Array.from({ length: 12 }, (_, i) => `2000-${String(i + 1).padStart(2, "0")}`);

export function BillEditor({ state, householdId, onClose, onChanged }: {
  state: BillEditorState | null;
  householdId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [pattern, setPattern] = useState("");
  const [day, setDay] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [month, setMonth] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!state) return;
    const b = state.bill;
    const d = state.draft;
    setName(b?.name ?? d?.name ?? "");
    setPattern(b?.pattern ?? d?.pattern ?? "");
    setDay(String(b?.due_day ?? d?.due_day ?? ""));
    const exp = b?.expected_amount ?? d?.expected_amount ?? null;
    setAmount(exp != null ? String(exp).replace(".", ",") : "");
    setFrequency(b?.frequency ?? "MONTHLY");
    setMonth(b?.due_month ?? new Date().getMonth() + 1);
  }, [state]);

  if (!state) return null;
  const dayNumber = Number(day);
  const valid = name.trim().length > 0 && Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= 31;

  async function save() {
    setBusy(true);
    const row = {
      name: name.trim(),
      pattern: pattern.trim() || null,
      expected_amount: parseMoney(amount),
      due_day: dayNumber,
      frequency,
      due_month: frequency === "YEARLY" ? month : null,
    };
    const { error } = state!.bill
      ? await supabase.from("bills").update(row).eq("id", state!.bill.id)
      : await supabase.from("bills").insert({ ...row, household_id: householdId });
    setBusy(false);
    if (error) return Alert.alert("Erro", error.message);
    onChanged();
    onClose();
  }

  function remove() {
    Alert.alert("Remover conta", `Remover "${state!.bill!.name}" e as baixas manuais dela?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("bills").delete().eq("id", state!.bill!.id);
          if (error) return Alert.alert("Erro", error.message);
          onChanged();
          onClose();
        },
      },
    ]);
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", padding: 16, paddingBottom: 16 + insets.bottom }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", marginBottom: 8 }}>
              {state.bill ? "Editar conta fixa" : "Nova conta fixa"}
            </Text>

            <Input placeholder="Nome (ex.: Luz)" value={name} onChangeText={setName} autoCapitalize="sentences" />

            <View style={{ flexDirection: "row", marginVertical: 6 }}>
              <Chip label="Mensal" active={frequency === "MONTHLY"} onPress={() => setFrequency("MONTHLY")} />
              <Chip label="Anual" active={frequency === "YEARLY"} onPress={() => setFrequency("YEARLY")} />
            </View>
            {frequency === "YEARLY" && (
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {MONTH_KEYS.map((k, i) => (
                  <View key={k} style={{ marginBottom: 6 }}>
                    <Chip label={shortMonth(k)} active={month === i + 1} onPress={() => setMonth(i + 1)} />
                  </View>
                ))}
              </View>
            )}

            <Input placeholder="Dia do vencimento (1 a 31)" value={day} onChangeText={setDay} keyboardType="number-pad" />
            <Input placeholder="Valor esperado (opcional)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

            <Input placeholder="Trecho da descrição (ex.: SABESP)" value={pattern} onChangeText={setPattern} autoCapitalize="characters" />
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
              O app dá baixa sozinho quando achar uma saída com esse trecho em qualquer parte da descrição, perto do vencimento. Sem trecho, só a baixa manual funciona.
            </Text>

            <Button title="Salvar" onPress={save} disabled={busy || !valid} />
            {state.bill && <Button title="Remover conta" onPress={remove} secondary />}
            <Button title="Cancelar" onPress={onClose} secondary />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
