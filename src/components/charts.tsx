import { Pressable, Text, View } from "react-native";
import { brl, daysInMonth, firstWeekday } from "../lib/finance";
import { isHidden } from "../lib/privacyState";
import { colors } from "../theme";

/** Barra única dividida em segmentos proporcionais (saldo por conta). */
export function StackedBar({ parts }: { parts: { value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + Math.max(p.value, 0), 0);
  return (
    <View style={{ flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: colors.cardAlt }}>
      {total > 0 &&
        parts.map((p, i) =>
          p.value > 0 ? <View key={i} style={{ flex: p.value / total, backgroundColor: p.color }} /> : null,
        )}
    </View>
  );
}

/** Barras horizontais com rótulo e valor (categorias). */
export function HBars({ items }: { items: { label: string; value: number; color: string }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <View>
      {items.map((i) => (
        <View key={i.label} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>{i.label}</Text>
            <Text style={{ color: colors.muted }}>{brl(i.value)}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardAlt }}>
            <View style={{ width: `${(i.value / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: i.color }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Colunas verticais (gastos por mês). */
export function VBars({ items, highlight }: { items: { label: string; value: number; key: string }[]; highlight: string }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 130 }}>
      {items.map((i) => (
        <View key={i.key} style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 4 }}>
            {i.value > 0 ? (isHidden() ? "•" : Math.round(i.value / 100) / 10 + "k") : ""}
          </Text>
          <View
            style={{
              width: 22,
              height: Math.max((i.value / max) * 90, 3),
              borderRadius: 6,
              backgroundColor: i.key === highlight ? colors.primary : colors.cardAlt,
            }}
          />
          <Text style={{ color: i.key === highlight ? colors.text : colors.muted, fontSize: 11, marginTop: 6 }}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Calendário do mês com a intensidade de gasto por dia. */
export function SpendingCalendar({ month, byDay, selected, onSelect }: {
  month: string;
  byDay: Record<string, number>;
  selected: string | null;
  onSelect: (day: string) => void;
}) {
  const days = daysInMonth(month);
  const offset = firstWeekday(month);
  const max = Math.max(...Object.values(byDay), 1);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));

  return (
    <View>
      <View style={{ flexDirection: "row", marginBottom: 6 }}>
        {WEEK.map((w, i) => (
          <Text key={i} style={{ flex: 1, textAlign: "center", color: colors.muted, fontSize: 12 }}>{w}</Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row" }}>
          {row.map((d, c) => {
            if (!d) return <View key={c} style={{ flex: 1, aspectRatio: 1, margin: 2 }} />;
            const key = `${month}-${String(d).padStart(2, "0")}`;
            const v = byDay[key] ?? 0;
            const intensity = v > 0 ? 0.25 + 0.75 * (v / max) : 0;
            const isSel = selected === key;
            return (
              <Pressable
                key={c}
                onPress={() => onSelect(key)}
                style={{
                  flex: 1, aspectRatio: 1, margin: 2, borderRadius: 8, alignItems: "center", justifyContent: "center",
                  backgroundColor: v > 0 ? `rgba(124,92,255,${intensity})` : colors.cardAlt,
                  borderWidth: isSel ? 2 : 0, borderColor: colors.text,
                }}
              >
                <Text style={{ color: v > 0 ? "#fff" : colors.muted, fontSize: 12, fontWeight: v > 0 ? "700" : "400" }}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
