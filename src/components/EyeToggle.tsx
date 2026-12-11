import { Pressable, View } from "react-native";
import { usePrivacy } from "../lib/privacy";
import { colors } from "../theme";

/** Olho aberto = valores visíveis. Olho riscado = valores escondidos. Desenhado só com Views. */
export function EyeToggle() {
  const { hidden, toggle } = usePrivacy();
  const color = hidden ? colors.primary : colors.muted;
  return (
    <Pressable
      onPress={toggle}
      hitSlop={14}
      accessibilityRole="button"
      accessibilityLabel={hidden ? "Mostrar valores" : "Esconder valores"}
      style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
    >
      <View style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: 26, height: 16, borderRadius: 9, borderWidth: 2, borderColor: color,
            alignItems: "center", justifyContent: "center",
          }}
        >
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
        </View>
        {hidden && (
          <View
            style={{
              position: "absolute", width: 32, height: 2.5, borderRadius: 2, backgroundColor: color,
              transform: [{ rotate: "-40deg" }],
            }}
          />
        )}
      </View>
    </Pressable>
  );
}
