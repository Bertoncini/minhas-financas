import { useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ScopeBar } from "../components/filters";
import { brl, isExpense, Scope, txMonth } from "../lib/finance";
import { Account, Member, Transaction } from "../lib/supabase";
import { colors, palette } from "../theme";
import { Card } from "../ui";
import { EyeToggle } from "../components/EyeToggle";

interface Props {
  accounts: Account[];
  transactions: Transaction[];
  members: Member[];
  scope: Scope;
  onScope: (s: Scope) => void;
  month: string;
  onOpenAccount: (accountId: string) => void;
}

const fmtDate = (d: string | null) => (d ? d.split("-").reverse().join("/") : "-");

export function AccountsScreen({ accounts, transactions, members, scope, onScope, month, onOpenAccount }: Props) {
  const accById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const spentByAccount = useMemo(() => {
    const r: Record<string, number> = {};
    for (const t of transactions) {
      if (txMonth(t) !== month) continue;
      if (isExpense(t, accById.get(t.account_id))) r[t.account_id] = (r[t.account_id] ?? 0) + Math.abs(t.amount);
    }
    return r;
  }, [transactions, accById, month]);

  const visible = members.filter((m) => scope === "ALL" || m.user_id === scope);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}>Contas e cartões</Text>
        <EyeToggle />
      </View>
      <ScopeBar members={members} scope={scope} onChange={onScope} />

      {visible.map((m) => {
        const mine = accounts.filter((a) => a.owner_id === m.user_id);
        return (
          <View key={m.user_id} style={{ marginTop: 20 }}>
            <Text style={{ color: colors.muted, marginBottom: 8 }}>{m.display_name}</Text>
            {mine.length === 0 && <Text style={{ color: colors.muted }}>Nenhuma conta conectada.</Text>}
            {mine.map((a, i) => (
              <Pressable key={a.id} onPress={() => onOpenAccount(a.id)}>
                <Card style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette[i % palette.length], marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={1}>{a.name}</Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {a.type === "CREDIT" ? "Cartão de crédito" : "Conta"} · {a.original_name}
                      </Text>
                    </View>
                  </View>

                  {a.type === "CREDIT" ? (
                    <CreditDetails a={a} />
                  ) : (
                    <>
                      <Text style={{ color: colors.muted, marginTop: 12 }}>Saldo</Text>
                      <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>{brl(a.balance ?? 0)}</Text>
                    </>
                  )}
                  <Text style={{ color: colors.muted, marginTop: 10, fontSize: 12 }}>
                    Gasto no mês: <Text style={{ color: colors.text }}>{brl(spentByAccount[a.id] ?? 0)}</Text>
                  </Text>
                </Card>
              </Pressable>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

function CreditDetails({ a }: { a: Account }) {
  const limit = a.credit_limit ?? 0;
  const used = limit > 0 && a.available_credit != null ? limit - a.available_credit : null;
  const pct = used != null && limit > 0 ? Math.min(used / limit, 1) : 0;
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={{ color: colors.muted }}>Fatura atual</Text>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>{brl(Math.abs(a.balance ?? 0))}</Text>
      {limit > 0 && (
        <>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, marginTop: 10 }}>
            <View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: pct > 0.8 ? colors.red : colors.primary }} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Disponível {brl(a.available_credit ?? 0)}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Limite {brl(limit)}</Text>
          </View>
        </>
      )}
      {(a.due_date || a.close_date) && (
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
          {[a.close_date && `Fecha ${fmtDate(a.close_date)}`, a.due_date && `Vence ${fmtDate(a.due_date)}`].filter(Boolean).join(" · ")}
        </Text>
      )}
    </View>
  );
}
