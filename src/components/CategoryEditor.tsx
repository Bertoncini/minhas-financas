import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert } from "../lib/dialog";
import { translateCategory } from "../lib/categoryNames";
import { brl, money, norm, suggestPattern } from "../lib/finance";
import { supabase, Transaction } from "../lib/supabase";
import { colors } from "../theme";
import { Button, Chip, Input } from "../ui";

export const DEFAULT_CATEGORIES = [
  "Salário", "Despesa fixa", "Assinaturas", "Mercado", "Restaurantes", "Transporte",
  "Saúde", "Lazer", "Educação", "Compras", "Outros",
];

/** Quantas sugestões mostrar de uma vez. O resto aparece ao digitar. */
const MAX_SUGGESTIONS = 8;

type Mode = "ONE" | "SIMILAR" | "BANK_CATEGORY";

interface Props {
  tx: Transaction | null;
  transactions: Transaction[];
  categories: string[];
  householdId: string;
  onClose: () => void;
  onChanged: () => void;
  onCreateBill: (tx: Transaction) => void;
}

function LinkButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} style={{ paddingVertical: 10, opacity: disabled ? 0.5 : 1 }}>
      <Text style={{ color: colors.primary, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
}

export function CategoryEditor({ tx, ...rest }: Props) {
  if (!tx) return null;
  // Remonta o formulário para cada transação aberta, já com os valores iniciais.
  return <CategoryForm key={tx.id} tx={tx} {...rest} />;
}

function CategoryForm({ tx, transactions, categories, householdId, onClose, onChanged, onCreateBill }: Props & { tx: Transaction }) {
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState(tx.category ?? "");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("ONE");
  const [pattern, setPattern] = useState(() => suggestPattern(tx.description));
  const [busy, setBusy] = useState(false);

  // Categorias mais usadas primeiro; as sugeridas pelo app entram mesmo sem uso.
  const ranked = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of categories) count.set(c, 0);
    for (const t of transactions) if (t.category) count.set(t.category, (count.get(t.category) ?? 0) + 1);
    return [...count.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))
      .map(([c]) => c);
  }, [categories, transactions]);

  const q = norm(query);
  const found = useMemo(() => (q ? ranked.filter((c) => norm(c).includes(q)) : ranked), [ranked, q]);
  const shown = found.slice(0, MAX_SUGGESTIONS);
  const hiddenCount = found.length - shown.length;
  const typed = query.trim();
  const canCreate = typed.length > 0 && !ranked.some((c) => norm(c) === q);

  const matches = useMemo(() => {
    const p = norm(pattern);
    if (!p) return 0;
    return transactions.filter((t) => t.description && norm(t.description).startsWith(p)).length;
  }, [pattern, transactions]);

  const bankCategory = tx.category_original ?? null;
  const bankCategoryPt = translateCategory(bankCategory);
  const bankMatches = useMemo(
    () => (bankCategory ? transactions.filter((t) => t.category_original && norm(t.category_original) === norm(bankCategory)).length : 0),
    [bankCategory, transactions],
  );

  const cat = category.trim();
  const changed = cat.length > 0 && cat !== (tx.category ?? "");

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

  // Ao criar uma regra a partir desta transação, remove a alteração manual dela; senão a
  // alteração continuaria valendo (tem prioridade sobre regras) e a regra não mudaria esta transação.
  const insertRule = async (row: { match_field: "DESCRIPTION" | "CATEGORY"; pattern: string | null }) => {
    const res = await supabase.from("category_rules").insert({ household_id: householdId, category: cat, ...row });
    if (res.error || !tx.category_override) return res;
    return await supabase.rpc("set_transaction_category", { p_tx: tx.id, p_category: "" });
  };

  const save = () => {
    if (mode === "ONE") return run(() => supabase.rpc("set_transaction_category", { p_tx: tx.id, p_category: cat }));
    if (mode === "SIMILAR") return run(() => insertRule({ match_field: "DESCRIPTION", pattern: pattern.trim() }));
    return run(() => insertRule({ match_field: "CATEGORY", pattern: bankCategory }));
  };
  const resetThis = () => run(() => supabase.rpc("set_transaction_category", { p_tx: tx.id, p_category: "" }));
  const pick = (c: string) => {
    setCategory(c);
    setQuery("");
  };

  const saveDisabled =
    busy || !cat || (mode === "ONE" ? !changed : mode === "SIMILAR" ? !pattern.trim() : !bankCategory);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", padding: 16, paddingBottom: 16 + insets.bottom }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            {/* Transação */}
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Alterar categoria</Text>
            <Text style={{ color: colors.text, marginTop: 6, fontWeight: "600" }} numberOfLines={1}>{tx.description}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
              {tx.unconverted ? money(Math.abs(tx.amount), tx.original_currency!) : brl(Math.abs(tx.amount))}
              {tx.original_currency && !tx.unconverted ? ` (${money(Math.abs(tx.original_amount!), tx.original_currency)})` : ""}
              {" · do banco: "}{bankCategoryPt ?? "sem categoria"}
              {bankCategory && bankCategoryPt !== bankCategory ? ` (${bankCategory})` : ""}
            </Text>

            {/* Categoria escolhida */}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 16 }}>
              <Text style={{ color: colors.muted }}>Categoria: </Text>
              <Text style={{ color: cat ? colors.text : colors.muted, fontWeight: "700", flex: 1 }} numberOfLines={1}>
                {cat || "nenhuma"}
              </Text>
            </View>

            {/* Busca + sugestões */}
            <Input placeholder="Buscar ou criar categoria" value={query} onChangeText={setQuery} autoCapitalize="sentences" />
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {canCreate && (
                <View style={{ marginBottom: 8 }}>
                  <Chip label={`+ Criar "${typed}"`} active={false} onPress={() => pick(typed)} />
                </View>
              )}
              {shown.map((c) => (
                <View key={c} style={{ marginBottom: 8 }}>
                  <Chip label={c} active={cat === c} onPress={() => pick(c)} />
                </View>
              ))}
            </View>
            {hiddenCount > 0 && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                + {hiddenCount} {hiddenCount === 1 ? "categoria" : "categorias"}. Digite para encontrar.
              </Text>
            )}
            {q.length > 0 && found.length === 0 && !canCreate && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>Nenhuma categoria encontrada.</Text>
            )}

            {/* Onde aplicar */}
            <Text style={{ color: colors.muted, marginTop: 16, marginBottom: 6 }}>Aplicar em</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              <View style={{ marginBottom: 8 }}><Chip label="Só esta" active={mode === "ONE"} onPress={() => setMode("ONE")} /></View>
              <View style={{ marginBottom: 8 }}><Chip label="Mesma descrição" active={mode === "SIMILAR"} onPress={() => setMode("SIMILAR")} /></View>
              {bankCategory && (
                <View style={{ marginBottom: 8 }}>
                  <Chip label="Categoria do banco" active={mode === "BANK_CATEGORY"} onPress={() => setMode("BANK_CATEGORY")} />
                </View>
              )}
            </View>
            {mode === "SIMILAR" && (
              <View style={{ marginTop: 6 }}>
                <Input placeholder="Descrição começa com..." value={pattern} onChangeText={setPattern} autoCapitalize="characters" />
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {matches} {matches === 1 ? "transação" : "transações"} hoje, e as futuras com o mesmo início.
                </Text>
              </View>
            )}
            {mode === "BANK_CATEGORY" && bankCategory && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Toda transação que o banco classificar como &quot;{bankCategoryPt}&quot; passa a aparecer como &quot;{cat || "..."}&quot;:
                {" "}{bankMatches} hoje, e as futuras. Alterações feitas em uma transação ou por descrição continuam valendo.
              </Text>
            )}

            <View style={{ marginTop: 12 }}>
              <Button title={busy ? "Salvando..." : "Salvar"} onPress={save} disabled={saveDisabled} />
            </View>

            {/* Ações secundárias */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 4 }}>
              <LinkButton title="Criar conta fixa" onPress={() => { onClose(); onCreateBill(tx); }} disabled={busy} />
              {tx.category_override ? <LinkButton title="Desfazer alteração" onPress={resetThis} disabled={busy} /> : null}
              <LinkButton title="Cancelar" onPress={onClose} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
