import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { MonthBar, ScopeBar } from "../components/filters";
import { billLabel, CardMonthMode } from "../lib/billing";
import { brl, isExpense, isIncome, money, norm, Scope, txMonth } from "../lib/finance";
import { Account, Member, Transaction } from "../lib/supabase";
import { colors } from "../theme";
import { Chip, Input } from "../ui";
import { EyeToggle } from "../components/EyeToggle";

type Kind = "ALL" | "BANK" | "CREDIT";

interface Props {
  transactions: Transaction[];
  accounts: Account[];
  members: Member[];
  scope: Scope;
  onScope: (s: Scope) => void;
  month: string;
  onMonth: (m: string) => void;
  accountFilter: string | null;
  onAccountFilter: (id: string | null) => void;
  onEdit: (t: Transaction) => void;
  onBackToAccounts: () => void;
  cardMode: CardMonthMode;
  onCardMode: (m: CardMonthMode) => void;
}

export function TransactionsScreen({ transactions, accounts, members, scope, onScope, month, onMonth, accountFilter, onAccountFilter, onEdit, onBackToAccounts, cardMode, onCardMode }: Props) {
  const [kind, setKind] = useState<Kind>("ALL");
  const [query, setQuery] = useState("");

  const accById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const nameById = useMemo(() => new Map(members.map((m) => [m.user_id, m.display_name])), [members]);

  const q = norm(query);
  const filtered = transactions.filter((t) => {
    if (txMonth(t) !== month) return false;
    if (scope !== "ALL" && t.owner_id !== scope) return false;
    if (accountFilter && t.account_id !== accountFilter) return false;
    if (kind !== "ALL" && accById.get(t.account_id)?.type !== kind) return false;
    if (q) {
      // Descrição, categoria exibida e categoria original do banco; sem diferenciar maiúsculas nem acentos.
      const text = norm([t.description, t.category, t.category_original].filter(Boolean).join(" "));
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const spent = filtered.filter((t) => isExpense(t, accById.get(t.account_id))).reduce((s, t) => s + Math.abs(t.amount), 0);
  const filteredAccount = accountFilter ? accById.get(accountFilter) : null;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        {filteredAccount && (
          <Pressable
            onPress={onBackToAccounts}
            hitSlop={10}
            accessibilityRole="button"
            style={{
              marginBottom: 10, alignSelf: "flex-start", flexDirection: "row", alignItems: "center",
              paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.primary,
            }}
          >
            <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 18, marginRight: 6, lineHeight: 20 }}>‹</Text>
            <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 15 }}>Voltar para contas</Text>
          </Pressable>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}>Transações</Text>
          <EyeToggle />
        </View>
        <ScopeBar members={members} scope={scope} onChange={onScope} />
        <View style={{ flexDirection: "row", marginTop: 10 }}>
          <Chip label="Tudo" active={kind === "ALL"} onPress={() => setKind("ALL")} />
          <Chip label="Conta" active={kind === "BANK"} onPress={() => setKind("BANK")} />
          <Chip label="Cartão" active={kind === "CREDIT"} onPress={() => setKind("CREDIT")} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
          <Text style={{ color: colors.muted, marginRight: 8 }}>Cartão por</Text>
          <Chip label="Fatura" active={cardMode === "BILL"} onPress={() => onCardMode("BILL")} />
          <Chip label="Data da compra" active={cardMode === "PURCHASE"} onPress={() => onCardMode("PURCHASE")} />
        </View>
        {filteredAccount && (
          <View style={{ flexDirection: "row", marginTop: 6 }}>
            <Chip label={`${filteredAccount.name}  ✕`} active onPress={() => onAccountFilter(null)} />
          </View>
        )}
        <Input placeholder="Buscar por descrição ou categoria" value={query} onChangeText={setQuery} />
        <MonthBar month={month} onChange={onMonth} />
        <Text style={{ color: colors.muted, marginBottom: 8 }}>
          Gastos: <Text style={{ color: colors.text, fontWeight: "700" }}>{brl(spent)}</Text>
        </Text>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        ListEmptyComponent={<Text style={{ color: colors.muted, paddingVertical: 16 }}>Nenhuma transação neste período.</Text>}
        renderItem={({ item: t }) => {
          const acc = accById.get(t.account_id);
          const expense = isExpense(t, acc);
          const income = isIncome(t, acc);
          // Sinal pelo sentido do dinheiro; cinza quando não conta como gasto nem entrada (ex.: transferência própria).
          const outflow = acc?.type === "CREDIT" ? t.amount > 0 : t.type === "DEBIT";
          return (
            <Pressable onPress={() => onEdit(t)} style={{ flexDirection: "row", paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={1}>{t.description ?? "Sem descrição"}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                  {t.date.slice(0, 10).split("-").reverse().join("/")} · {nameById.get(t.owner_id)} · {accById.get(t.account_id)?.name}
                </Text>
                {t.category && <Text style={{ color: t.category_edited ? colors.primary : colors.muted, fontSize: 12 }}>{t.category}</Text>}
                {(t.bill_month_effective || (t.total_installments ?? 0) > 1) && (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {t.bill_month_effective ? `Fatura vence em ${t.bill_estimated ? "≈ " : ""}${billLabel(t.bill_month_effective)}` : ""}
                    {t.bill_month_effective && (t.total_installments ?? 0) > 1 ? " · " : ""}
                    {(t.total_installments ?? 0) > 1 ? `Parcela ${t.installment_number ?? "?"}/${t.total_installments}` : ""}
                  </Text>
                )}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: expense ? colors.red : income ? colors.green : colors.muted, fontWeight: "700" }}>
                  {outflow ? "-" : "+"}
                  {t.unconverted ? money(Math.abs(t.amount), t.original_currency!) : brl(Math.abs(t.amount))}
                </Text>
                {t.original_currency && !t.unconverted && (
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    {money(Math.abs(t.original_amount!), t.original_currency)}
                  </Text>
                )}
                {t.unconverted && <Text style={{ color: colors.yellow, fontSize: 11, marginTop: 2 }}>sem valor em reais</Text>}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
