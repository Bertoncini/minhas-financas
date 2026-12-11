import { Pressable, ScrollView, Text, View } from "react-native";
import { monthLabel, Scope, shiftMonth } from "../lib/finance";
import { Member } from "../lib/supabase";
import { colors } from "../theme";
import { Chip } from "../ui";

export function ScopeBar({ members, scope, onChange }: {
  members: Member[];
  scope: Scope;
  onChange: (s: Scope) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
      <Chip label="Grupo" active={scope === "ALL"} onPress={() => onChange("ALL")} />
      {members.map((m) => (
        <Chip key={m.user_id} label={m.display_name} active={scope === m.user_id} onPress={() => onChange(m.user_id)} />
      ))}
    </ScrollView>
  );
}

export function MonthBar({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginVertical: 12 }}>
      <Pressable onPress={() => onChange(shiftMonth(month, -1))} hitSlop={12}>
        <Text style={{ color: colors.text, fontSize: 24 }}>‹</Text>
      </Pressable>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{monthLabel(month)}</Text>
      <Pressable onPress={() => onChange(shiftMonth(month, 1))} hitSlop={12}>
        <Text style={{ color: colors.text, fontSize: 24 }}>›</Text>
      </Pressable>
    </View>
  );
}
