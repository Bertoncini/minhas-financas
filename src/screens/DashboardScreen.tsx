import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { BillAlerts } from "../components/BillAlerts";
import { BillInstance } from "../lib/bills";
import { HBars, SpendingCalendar, StackedBar, VBars } from "../components/charts";
import { MonthBar, ScopeBar } from "../components/filters";
import { brl, dayKey, isExpense, isIncome, isSalary, monthKeyOf, monthLabel, Scope, shiftMonth, shortMonth, txMonth } from "../lib/finance";
import { Account, Member, Transaction } from "../lib/supabase";
import { colors, palette } from "../theme";
import { EyeToggle } from "../components/EyeToggle";
import { Donut } from "../components/Donut";
import { Card, SectionTitle } from "../ui";

interface Props {
  transactions: Transaction[];
  accounts: Account[];
  members: Member[];
  scope: Scope;
  onScope: (s: Scope) => void;
  month: string;
  onMonth: (m: string) => void;
  userName: string;
  alerts: BillInstance[];
  onOpenBills: () => void;
}

export function DashboardScreen({ transactions, accounts, members, scope, onScope, month, onMonth, userName, alerts, onOpenBills }: Props) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const accById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const scopedAccounts = accounts.filter((a) => scope === "ALL" || a.owner_id === scope);
  const scopedTx = useMemo(
    () => transactions.filter((t) => scope === "ALL" || t.owner_id === scope),
    [transactions, scope],
  );

  const bankAccounts = scopedAccounts.filter((a) => a.type === "BANK");
  const cardAccounts = scopedAccounts.filter((a) => a.type === "CREDIT");
  const totalBalance = bankAccounts.reduce((s, a) => s + (a.balance ?? 0), 0);
  const totalBills = cardAccounts.reduce((s, a) => s + Math.abs(a.balance ?? 0), 0);

  const stats = useMemo(() => {
    const byDay: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const byMonth: Record<string, number> = {};
    let spent = 0;
    let income = 0;
    let salary = 0;
    let salaryCount = 0;
    for (const t of scopedTx) {
      const acc = accById.get(t.account_id);
      const m = txMonth(t);
      if (isExpense(t, acc)) {
        const v = Math.abs(t.amount);
        byMonth[m] = (byMonth[m] ?? 0) + v;
        // O calendário mostra o dia em que o dinheiro foi gasto, mesmo se a compra cair na fatura de outro mês.
        if (t.date.slice(0, 7) === month) byDay[dayKey(t)] = (byDay[dayKey(t)] ?? 0) + v;
        if (m === month) {
          spent += v;
          const c = t.category ?? "Outros";
          byCategory[c] = (byCategory[c] ?? 0) + v;
        }
      } else if (m === month && isIncome(t, acc)) {
        income += Math.abs(t.amount);
        if (isSalary(t)) {
          salary += Math.abs(t.amount);
          salaryCount++;
        }
      }
    }
    return { byDay, byCategory, byMonth, spent, income, salary, salaryCount };
  }, [scopedTx, accById, month]);

  const prevSpent = stats.byMonth[shiftMonth(month, -1)] ?? 0;
  const variation = prevSpent > 0 ? ((stats.spent - prevSpent) / prevSpent) * 100 : null;

  // Todas as categorias com gasto no mês, da maior para a menor.
  const categories = Object.entries(stats.byCategory)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({ label, value, color: palette[i % palette.length] }));

  // Rosca: as 5 maiores e o resto somado em "Outras".
  const TOP = 5;
  const topCategories = categories.slice(0, TOP);
  const othersTotal = categories.slice(TOP).reduce((s, c) => s + c.value, 0);
  const donutItems = othersTotal > 0 ? [...topCategories, { label: "Outras", value: othersTotal, color: colors.muted }] : topCategories;

  const last6 = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((k) => ({
    key: k,
    label: shortMonth(k),
    value: stats.byMonth[k] ?? 0,
  }));

  const dayTx = selectedDay
    ? scopedTx.filter((t) => dayKey(t) === selectedDay && isExpense(t, accById.get(t.account_id)))
    : [];

  const ownerName = (id: string) => members.find((m) => m.user_id === id)?.display_name ?? "";

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <View>
          <Text style={{ color: colors.muted }}>Olá,</Text>
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}>{userName}</Text>
        </View>
        <EyeToggle />
      </View>
      <ScopeBar members={members} scope={scope} onChange={(s) => { onScope(s); setSelectedDay(null); }} />

      <BillAlerts alerts={alerts} onPress={onOpenBills} />

      <Card style={{ marginTop: 16 }}>
        <Text style={{ color: colors.muted }}>Saldo em contas</Text>
        <Text style={{ color: colors.text, fontSize: 32, fontWeight: "700", marginVertical: 6 }}>{brl(totalBalance)}</Text>
        <StackedBar parts={bankAccounts.map((a, i) => ({ value: a.balance ?? 0, color: palette[i % palette.length] }))} />
        {bankAccounts.length === 0 && <Text style={{ color: colors.muted, marginTop: 8 }}>Nenhuma conta conectada.</Text>}
        {bankAccounts.map((a, i) => (
          <View key={a.id} style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette[i % palette.length], marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text }} numberOfLines={1}>{a.name}</Text>
              {scope === "ALL" && <Text style={{ color: colors.muted, fontSize: 12 }}>{ownerName(a.owner_id)}</Text>}
            </View>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{brl(a.balance ?? 0)}</Text>
          </View>
        ))}
      </Card>

      <View style={{ flexDirection: "row", marginTop: 12 }}>
        <Card style={{ flex: 1, marginRight: 6 }}>
          <Text style={{ color: colors.muted }}>Faturas de cartão</Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", marginTop: 6 }}>{brl(totalBills)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{cardAccounts.length === 1 ? "1 cartão" : `${cardAccounts.length} cartões`}</Text>
        </Card>
        <Card style={{ flex: 1, marginLeft: 6 }}>
          <Text style={{ color: colors.muted }}>Salário</Text>
          <Text style={{ color: colors.green, fontSize: 20, fontWeight: "700", marginTop: 6 }}>{brl(stats.salary)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
            {stats.salaryCount === 1 ? "1 entrada" : `${stats.salaryCount} entradas`}
          </Text>
        </Card>
      </View>

      <Card style={{ marginTop: 12 }}>
        <Text style={{ color: colors.muted }}>Entradas no mês</Text>
        <Text style={{ color: colors.green, fontSize: 20, fontWeight: "700", marginTop: 6 }}>{brl(stats.income)}</Text>
        <View style={{ flexDirection: "row", marginTop: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Salário</Text>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{brl(stats.salary)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Outras entradas</Text>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{brl(stats.income - stats.salary)}</Text>
          </View>
        </View>
        {stats.salaryCount === 0 && stats.income > 0 && (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>
            Para separar o salário, toque na entrada em Transações e escolha a categoria Salário.
          </Text>
        )}
      </Card>

      <MonthBar month={month} onChange={(m) => { onMonth(m); setSelectedDay(null); }} />

      <Card>
        <Text style={{ color: colors.muted }}>Gastos em {monthLabel(month)}</Text>
        <Text style={{ color: colors.text, fontSize: 32, fontWeight: "700", marginVertical: 6 }}>{brl(stats.spent)}</Text>
        {variation !== null && (
          <Text style={{ color: variation > 0 ? colors.red : colors.green }}>
            {variation > 0 ? "▲" : "▼"} {Math.abs(variation).toFixed(0)}% em relação ao mês anterior
          </Text>
        )}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionTitle>Top 5 categorias</SectionTitle>
        {donutItems.length ? (
          <Donut items={donutItems} centerLabel="Gastos no mês" />
        ) : (
          <Text style={{ color: colors.muted }}>Sem gastos no mês.</Text>
        )}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionTitle>Calendário de gastos</SectionTitle>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: -6, marginBottom: 8 }}>Pela data da compra</Text>
        <SpendingCalendar month={month} byDay={stats.byDay} selected={selectedDay} onSelect={(d) => setSelectedDay(d === selectedDay ? null : d)} />
        {selectedDay && (
          <View style={{ marginTop: 12 }}>
            <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 6 }}>
              {selectedDay.split("-").reverse().join("/")} · {brl(stats.byDay[selectedDay] ?? 0)}
            </Text>
            {dayTx.length === 0 && <Text style={{ color: colors.muted }}>Sem gastos neste dia.</Text>}
            {dayTx.map((t) => (
              <View key={t.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>{t.description}</Text>
                <Text style={{ color: colors.red }}>{brl(Math.abs(t.amount))}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionTitle>Gastos por categoria</SectionTitle>
        {categories.length ? <HBars items={categories} /> : <Text style={{ color: colors.muted }}>Sem gastos no mês.</Text>}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionTitle>Últimos 6 meses</SectionTitle>
        <VBars items={last6} highlight={month} />
      </Card>
    </ScrollView>
  );
}

export const currentMonth = () => monthKeyOf(new Date());
