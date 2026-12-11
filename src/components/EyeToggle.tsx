import { Pressable } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { usePrivacy } from "../lib/privacy";
import { colors } from "../theme";

// Contorno de olho em formato de amêndoa, em uma grade de 24x24.
const EYE_PATH = "M1.5 12C4 7 7.8 4.5 12 4.5C16.2 4.5 20 7 22.5 12C20 17 16.2 19.5 12 19.5C7.8 19.5 4 17 1.5 12Z";

/** Olho aberto = valores visíveis. Olho riscado = valores escondidos. */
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
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
        <Path d={EYE_PATH} stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
        <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={1.8} />
        {hidden && (
          <>
            {/* faixa na cor do fundo para a risca não se misturar com o contorno */}
            <Line x1={4} y1={20} x2={20} y2={4} stroke={colors.bg} strokeWidth={4.2} strokeLinecap="round" />
            <Line x1={4} y1={20} x2={20} y2={4} stroke={color} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )}
      </Svg>
    </Pressable>
  );
}
