import { Pressable, Text, View } from "react-native";
import { BillInstance, describeDue } from "../lib/bills";
import { brl } from "../lib/finance";
import { colors } from "../theme";
import { Card } from "../ui";

export function BillAlerts({ alerts, onPress }: { alerts: BillInstance[]; onPress: () => void }) {
  if (alerts.length === 0) return null;
  const late = alerts.filter((a) => a.status === "OVERDUE").length;
  return (
    <Pressable onPress={onPress}>
      <Card style={{ marginTop: 16, borderColor: late ? colors.red : colors.yellow }}>
        <Text style={{ color: late ? colors.red : colors.yellow, fontWeight: "700", marginBottom: 6 }}>
          {late ? `${late} conta${late > 1 ? "s" : ""} atrasada${late > 1 ? "s" : ""}` : "Contas a vencer"}
        </Text>
        {alerts.slice(0, 4).map((a) => (
          <View key={`${a.bill.id}-${a.period}`} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
            <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>{a.bill.name}</Text>
            <Text style={{ color: a.status === "OVERDUE" ? colors.red : colors.yellow }}>
              {describeDue(a)}{a.bill.expected_amount != null ? ` · ${brl(a.bill.expected_amount)}` : ""}
            </Text>
          </View>
        ))}
        {alerts.length > 4 && <Text style={{ color: colors.muted, marginTop: 4 }}>+ {alerts.length - 4} outras</Text>}
      </Card>
    </Pressable>
  );
}
