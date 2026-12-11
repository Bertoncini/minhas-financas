import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { brl } from "../lib/finance";
import { colors } from "../theme";

export interface DonutItem {
  label: string;
  value: number;
  color: string;
}

const SIZE = 190;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;

/** Gráfico de rosca com legenda. Tocar numa fatia ou linha mostra o valor no centro. */
export function Donut({ items, centerLabel }: { items: DonutItem[]; centerLabel: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  const current = items.find((i) => i.label === selected);

  let offset = 0;
  const slices = items.map((item) => {
    const length = total > 0 ? (item.value / total) * CIRC : 0;
    const slice = { item, length, offset };
    offset += length;
    return slice;
  });

  return (
    <View>
      <View style={{ alignItems: "center", justifyContent: "center", marginVertical: 8 }}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={colors.cardAlt} strokeWidth={STROKE} fill="none" />
          {total > 0 &&
            slices.map(({ item, length, offset: off }) => (
              <Circle
                key={item.label}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                stroke={item.color}
                strokeWidth={selected === item.label ? STROKE + 6 : STROKE}
                strokeOpacity={selected && selected !== item.label ? 0.35 : 1}
                strokeDasharray={`${Math.max(length - 2, 0)} ${CIRC}`}
                strokeDashoffset={-off}
                rotation={-90}
                origin={`${SIZE / 2}, ${SIZE / 2}`}
                fill="none"
                onPress={() => setSelected(selected === item.label ? null : item.label)}
              />
            ))}
        </Svg>
        <View style={{ position: "absolute", alignItems: "center", width: SIZE - STROKE * 2 - 12 }} pointerEvents="none">
          <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
            {current ? current.label : centerLabel}
          </Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }} numberOfLines={1} adjustsFontSizeToFit>
            {brl(current ? current.value : total)}
          </Text>
          {current && total > 0 && (
            <Text style={{ color: colors.muted, fontSize: 12 }}>{((current.value / total) * 100).toFixed(1).replace(".", ",")}%</Text>
          )}
        </View>
      </View>

      {items.map((item) => (
        <Pressable
          key={item.label}
          onPress={() => setSelected(selected === item.label ? null : item.label)}
          style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, opacity: selected && selected !== item.label ? 0.5 : 1 }}
        >
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color, marginRight: 10 }} />
          <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>{item.label}</Text>
          <Text style={{ color: colors.muted, marginRight: 10, fontSize: 12 }}>
            {total > 0 ? ((item.value / total) * 100).toFixed(0) : 0}%
          </Text>
          <Text style={{ color: colors.text, fontWeight: "600" }}>{brl(item.value)}</Text>
        </Pressable>
      ))}
    </View>
  );
}
