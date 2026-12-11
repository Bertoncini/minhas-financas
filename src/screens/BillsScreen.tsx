import { useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import { Alert } from "../lib/dialog";
import { MonthBar } from "../components/filters";
import { assignTransactions, Bill, BillInstance, BillPayment, buildInstance, describeDue } from "../lib/bills";
import { brl } from "../lib/finance";
import { Account, supabase, Transaction } from "../lib/supabase";
import { colors } from "../theme";
import { Button, Card } from "../ui";
import { EyeToggle } from "../components/EyeToggle";

interface Props {
  bills: Bill[];
  payments: BillPayment[];
  transactions: Transaction[];
  accounts: Account[];
  householdId: string;
  month: string;
  onMonth: (m: string) => void;
  onEdit: (bill: Bill | null) => void;
  onChanged: () => void;
}

const STATUS_COLOR = { PAID: colors.green, OVERDUE: colors.red, SOON: colors.yellow, PENDING: colors.muted } as const;
const fmt = (d: string) => d.split("-").reverse().join("/");

export function BillsScreen({ bills, payments, transactions, accounts, householdId, month, onMonth, onEdit, onChanged }: Props) {
  const instances = useMemo(() => {
    const accById = new Map(accounts.map((a) => [a.id, a]));
    const list: BillInstance[] = [];
    for (const bill of bills) {
      if (!bill.active) continue;
      let period: string | null = null;
      if (bill.frequency === "MONTHLY") period = month;
      else if (bill.due_month === Number(month.slice(5))) period = month.slice(0, 4);
      if (!period) continue;
      list.push(buildInstance(bill, period, assignTransactions(bill, transactions, accById), payments));
    }
    return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [bills, payments, transactions, accounts, month]);

  const expected = instances.reduce((s, i) => s + (i.bill.expected_amount ?? i.reference ?? 0), 0);
  const paid = instances.filter((i) => i.status === "PAID");
  const paidTotal = paid.reduce((s, i) => s + (i.paidAmount ?? 0), 0);
  const late = instances.filter((i) => i.status === "OVERDUE").length;

  async function markPaid(i: BillInstance) {
    const { error } = await supabase.from("bill_payments").insert({
      bill_id: i.bill.id,
      household_id: householdId,
      period: i.period,
      amount: i.bill.expected_amount,
    });
    if (error) return Alert.alert("Erro", error.message);
    onChanged();
  }

  async function undo(i: BillInstance) {
    const { error } = await supabase.from("bill_payments").delete().eq("bill_id", i.bill.id).eq("period", i.period);
    if (error) return Alert.alert("Erro", error.message);
    onChanged();
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}>Contas fixas</Text>
        <EyeToggle />
      </View>
      <MonthBar month={month} onChange={onMonth} />

      <Card>
        <Text style={{ color: colors.muted }}>Previsto no mês</Text>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: "700", marginVertical: 4 }}>{brl(expected)}</Text>
        <Text style={{ color: colors.muted }}>
          Pago {brl(paidTotal)} · {paid.length} de {instances.length} contas
          {late > 0 ? <Text style={{ color: colors.red }}> · {late} atrasada{late > 1 ? "s" : ""}</Text> : null}
        </Text>
      </Card>

      <View style={{ marginTop: 12 }}>
        <Button title="+ Nova conta" onPress={() => onEdit(null)} />
      </View>

      {instances.length === 0 && (
        <Text style={{ color: colors.muted, marginTop: 8 }}>
          Nenhuma conta neste mês. Cadastre as contas fixas ou toque numa transação para criar uma a partir dela.
        </Text>
      )}

      {instances.map((i) => (
        <Card key={`${i.bill.id}-${i.period}`} style={{ marginTop: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16, flex: 1 }}>{i.bill.name}</Text>
            <Text style={{ color: STATUS_COLOR[i.status], fontWeight: "700" }}>{describeDue(i)}</Text>
          </View>
          <Text style={{ color: colors.muted, marginTop: 4 }}>
            Vencimento {fmt(i.dueDate)}
            {i.bill.expected_amount != null ? ` · Esperado ${brl(i.bill.expected_amount)}` : ""}
          </Text>
          {i.reference != null && i.status !== "PAID" && (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
              {i.bill.frequency === "YEARLY" ? "Ano anterior" : "Mês anterior"}: {brl(i.reference)}
            </Text>
          )}

          {i.status === "PAID" && (
            <Text style={{ color: colors.green, marginTop: 6 }}>
              {i.paidBy === "AUTO"
                ? `Pago ${fmt(i.paidTx[0].date.slice(0, 10))} · ${brl(i.paidAmount ?? 0)} (identificado automaticamente)`
                : `Marcado como pago${i.paidAmount != null ? ` · ${brl(i.paidAmount)}` : ""}`}
            </Text>
          )}
          {i.paidBy === "AUTO" && i.paidTx[0].description && (
            <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{i.paidTx[0].description}</Text>
          )}

          <View style={{ flexDirection: "row", marginTop: 6 }}>
            {i.paidBy !== "AUTO" && (
              <View style={{ flex: 1, marginRight: 6 }}>
                {i.paidBy === "MANUAL" ? (
                  <Button title="Desfazer baixa" onPress={() => undo(i)} secondary />
                ) : (
                  <Button title="Marcar como pago" onPress={() => markPaid(i)} />
                )}
              </View>
            )}
            <View style={{ flex: 1, marginLeft: i.paidBy !== "AUTO" ? 6 : 0 }}>
              <Button title="Editar" onPress={() => onEdit(i.bill)} secondary />
            </View>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}
