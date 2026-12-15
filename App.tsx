import { Session } from "@supabase/supabase-js";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BankFilterContext, BankOption } from "./src/lib/bankFilter";
import { assignMonths, CardMonthMode } from "./src/lib/billing";
import { PrivacyProvider, usePrivacy } from "./src/lib/privacy";
import { CategoryEditor, DEFAULT_CATEGORIES } from "./src/components/CategoryEditor";
import { BillEditor, BillEditorState } from "./src/components/BillEditor";
import { Bill, BillPayment, buildAlerts } from "./src/lib/bills";
import { itemLabel, labelAccounts, PluggyItemRow } from "./src/lib/labels";
import { applyCategories, Scope, suggestPattern } from "./src/lib/finance";
import { BillsScreen } from "./src/screens/BillsScreen";
import { Account, CardBill, CategoryRule, fetchAllTransactions, isConfigured, Member, supabase, Transaction } from "./src/lib/supabase";
import { CategoryRulesScreen } from "./src/screens/CategoryRulesScreen";
import { AccountsScreen } from "./src/screens/AccountsScreen";
import { AuthScreen } from "./src/screens/AuthScreen";
import { ConnectScreen } from "./src/screens/ConnectScreen";
import { currentMonth, DashboardScreen } from "./src/screens/DashboardScreen";
import { HouseholdScreen } from "./src/screens/HouseholdScreen";
import { TransactionsScreen } from "./src/screens/TransactionsScreen";
import { colors } from "./src/theme";

interface Household {
  id: string;
  name: string;
  invite_code: string;
}

type Tab = "home" | "accounts" | "bills" | "tx" | "banks";
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "home", label: "Resumo", icon: "◉" },
  { key: "accounts", label: "Contas", icon: "▤" },
  { key: "bills", label: "Fixas", icon: "☑" },
  { key: "tx", label: "Transações", icon: "⇄" },
  { key: "banks", label: "Bancos", icon: "⚙" },
];

function Main() {
  const insets = useSafeAreaInsets();
  usePrivacy(); // redesenha a tela inteira ao mostrar ou esconder valores
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [household, setHousehold] = useState<Household | null | undefined>(undefined);
  const [members, setMembers] = useState<Member[]>([]);
  const [rawAccounts, setAccounts] = useState<Account[]>([]);
  const [items, setItems] = useState<PluggyItemRow[]>([]);
  const [rawTransactions, setTransactions] = useState<Transaction[]>([]);
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [cardBills, setCardBills] = useState<CardBill[]>([]);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<BillPayment[]>([]);
  const [billEditor, setBillEditor] = useState<BillEditorState | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [scope, setScope] = useState<Scope>("ALL");
  const [month, setMonth] = useState(currentMonth());
  const [accountFilter, setAccountFilter] = useState<string | null>(null);
  const [bank, setBank] = useState<string>("ALL");
  const [cardMode, setCardModeState] = useState<CardMonthMode>("BILL");
  useEffect(() => {
    AsyncStorage.getItem("cardMonthMode")
      .then((v) => { if (v === "PURCHASE") setCardModeState("PURCHASE"); })
      .catch(() => {});
  }, []);
  const setCardMode = useCallback((m: CardMonthMode) => {
    setCardModeState(m);
    AsyncStorage.setItem("cardMonthMode", m).catch(() => {});
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // Ao entrar ou sair, volta ao Resumo e limpa filtros da sessão anterior.
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setTab("home");
        setScope("ALL");
        setAccountFilter(null);
        setBank("ALL");
        setMonth(currentMonth());
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    const { data: hh } = await supabase.from("households").select("id, name, invite_code").maybeSingle();
    setHousehold(hh ?? null);
    if (!hh) return;
    const [m, a, t, r, b, p, it, cb] = await Promise.all([
      supabase.from("household_members").select("user_id, display_name"),
      supabase.from("accounts").select("id, owner_id, pluggy_item_id, name, type, subtype, balance, credit_limit, available_credit, due_date, close_date"),
      fetchAllTransactions().then((data) => ({ data })).catch(() => ({ data: null })),
      supabase.from("category_rules").select("id, household_id, match_field, pattern, category").order("created_at"),
      supabase.from("bills").select("id, household_id, name, pattern, expected_amount, due_day, frequency, due_month, active, created_at").order("name"),
      supabase.from("bill_payments").select("id, bill_id, period, amount"),
      supabase.from("pluggy_items").select("id, item_id, owner_id, connector_name, display_name, status, last_synced_at").order("created_at"),
      supabase.from("card_bills").select("pluggy_id, account_id, due_date, closing_date"),
    ]);
    setCardBills(cb.data ?? []);
    setItems(it.data ?? []);
    setRules(r.data ?? []);
    setBills(b.data ?? []);
    setPayments(p.data ?? []);
    setMembers(m.data ?? []);
    setAccounts(a.data ?? []);
    if (t.data) setTransactions(t.data);
  }, []);

  useEffect(() => {
    if (session) load();
    else setHousehold(undefined);
  }, [session, load]);

  const transactions = useMemo(
    () => assignMonths(applyCategories(rawTransactions, rules), rawAccounts, cardMode, cardBills),
    [rawTransactions, rules, rawAccounts, cardMode, cardBills],
  );
  const accounts = useMemo(() => labelAccounts(rawAccounts, items), [rawAccounts, items]);
  const itemLabels = useMemo(
    () => Object.fromEntries(items.map((i) => [i.id, itemLabel(i, rawAccounts.filter((a) => a.pluggy_item_id === i.id))])),
    [items, rawAccounts],
  );
  // Filtro por banco (conexão): vale para Resumo, Contas e Transações.
  const visibleBanks: BankOption[] = useMemo(
    () => items.filter((i) => scope === "ALL" || i.owner_id === scope).map((i) => ({ id: i.id, label: itemLabels[i.id] ?? "Banco", owner_id: i.owner_id })),
    [items, itemLabels, scope],
  );
  const bankEff = visibleBanks.some((b) => b.id === bank) ? bank : "ALL";
  const accountsF = useMemo(
    () => (bankEff === "ALL" ? accounts : accounts.filter((a) => a.pluggy_item_id === bankEff)),
    [accounts, bankEff],
  );
  const transactionsF = useMemo(() => {
    if (bankEff === "ALL") return transactions;
    const ids = new Set(accountsF.map((a) => a.id));
    return transactions.filter((t) => ids.has(t.account_id));
  }, [transactions, accountsF, bankEff]);

  // Conta aberta a partir de Contas: o "voltar" do sistema retorna para Contas.
  const openAccount = useCallback((id: string) => {
    setAccountFilter(id);
    setTab("tx");
    if (Platform.OS === "web") window.history.pushState({ view: "account" }, "");
  }, []);
  const backToAccounts = useCallback(() => {
    setAccountFilter(null);
    setTab("accounts");
  }, []);
  const accountOpen = tab === "tx" && accountFilter !== null;

  useEffect(() => {
    if (!accountOpen) return;
    if (Platform.OS === "web") {
      const onPop = () => backToAccounts();
      window.addEventListener("popstate", onPop);
      return () => window.removeEventListener("popstate", onPop);
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      backToAccounts();
      return true;
    });
    return () => sub.remove();
  }, [accountOpen, backToAccounts]);

  // Na web, ao sair da conta pelo botão da tela ou pelo menu, descarta a entrada extra do histórico.
  const leaveAccount = useCallback((next: () => void) => {
    if (Platform.OS === "web" && window.history.state?.view === "account") {
      window.history.back(); // dispara popstate -> backToAccounts
      setTimeout(next, 0);
    } else {
      next();
    }
  }, []);

  const alerts = useMemo(() => buildAlerts(bills, payments, transactions, accounts), [bills, payments, transactions, accounts]);
  const categories = useMemo(() => {
    const used = transactions.map((t) => t.category).filter((c): c is string => !!c);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...rules.map((r) => r.category), ...used])).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [transactions, rules]);

  const isWeb = Platform.OS === "web";
  // Na web (PWA no iPhone) usa a área segura do aparelho em vez da altura da barra de status.
  const top: any = isWeb ? "env(safe-area-inset-top)" : insets.top;
  const bottomPad: any = isWeb ? "calc(env(safe-area-inset-bottom) + 12px)" : insets.bottom + 12;

  if (!isConfigured) {
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: "center", backgroundColor: colors.bg }}>
        <Text style={{ color: colors.text }}>Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env (veja .env.example).</Text>
      </View>
    );
  }
  if (!ready || (session && household === undefined)) {
    return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.bg }} color={colors.primary} />;
  }

  let content;
  if (!session) content = <AuthScreen />;
  else if (!household) content = <HouseholdScreen onDone={load} />;
  else {
    const memberNames = Object.fromEntries(members.map((m) => [m.user_id, m.display_name]));
    const me = memberNames[session.user.id] ?? "";
    content = (
      <BankFilterContext.Provider value={{ banks: visibleBanks, bank: bankEff, setBank }}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {tab === "home" && (
            <DashboardScreen
              transactions={transactionsF} accounts={accountsF} members={members}
              scope={scope} onScope={setScope} month={month} onMonth={setMonth} userName={me}
              alerts={alerts} onOpenBills={() => setTab("bills")}
            />
          )}
          {tab === "accounts" && (
            <AccountsScreen
              accounts={accountsF} transactions={transactionsF} members={members}
              scope={scope} onScope={setScope} month={month}
              onOpenAccount={openAccount}
            />
          )}
          {tab === "bills" && (
            <BillsScreen
              bills={bills} payments={payments} transactions={transactions} accounts={accounts}
              householdId={household.id} month={month} onMonth={setMonth}
              onEdit={(bill) => setBillEditor({ bill })} onChanged={load}
            />
          )}
          {tab === "tx" && (
            <TransactionsScreen
              transactions={transactionsF} accounts={accountsF} members={members}
              scope={scope} onScope={setScope} month={month} onMonth={setMonth}
              accountFilter={accountFilter} onAccountFilter={setAccountFilter}
              onEdit={setEditing}
              onBackToAccounts={() => leaveAccount(backToAccounts)}
              cardMode={cardMode} onCardMode={setCardMode}
            />
          )}
          {tab === "banks" && (
            <ConnectScreen userId={session.user.id} memberNames={memberNames} inviteCode={household.invite_code} items={items} itemLabels={itemLabels} accounts={accounts} onSynced={load} onOpenRules={() => setShowRules(true)} />
          )}
        </View>
        <CategoryEditor
          tx={editing} transactions={transactions} categories={categories}
          householdId={household.id} onClose={() => setEditing(null)} onChanged={load}
          onCreateBill={(t) => {
            const p = suggestPattern(t.description);
            setBillEditor({
              bill: null,
              draft: { name: p, pattern: p, due_day: Number(t.date.slice(8, 10)), expected_amount: Math.abs(t.amount) },
            });
          }}
        />
        <BillEditor state={billEditor} householdId={household.id} onClose={() => setBillEditor(null)} onChanged={load} />
        <CategoryRulesScreen visible={showRules} rules={rules} transactions={transactions} onClose={() => setShowRules(false)} onChanged={load} />
        <View style={{ flexDirection: "row", backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.border, paddingBottom: bottomPad }}>
          {TABS.map((t) => (
            <Pressable key={t.key} onPress={() => leaveAccount(() => { setAccountFilter(null); setTab(t.key); })} style={{ flex: 1, alignItems: "center", paddingTop: 10 }}>
              <Text style={{ fontSize: 20, color: tab === t.key ? colors.primary : colors.muted }}>{t.icon}</Text>
              <Text style={{ fontSize: 11, color: tab === t.key ? colors.text : colors.muted, marginTop: 2 }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      </BankFilterContext.Provider>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingTop: top }}>
        <StatusBar style="light" />
        {content}
      </View>
    </View>
  );
}

// Android 15+ desenha o app sob as barras do sistema: os insets mantêm o conteúdo visível.
export default function App() {
  return (
    <SafeAreaProvider>
      <PrivacyProvider>
        <Main />
      </PrivacyProvider>
    </SafeAreaProvider>
  );
}
