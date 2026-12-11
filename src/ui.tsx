import { ReactNode } from "react";
import { Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from "react-native";
import { colors } from "./theme";

export function Button({ title, onPress, disabled, secondary }: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, secondary && styles.buttonSecondary, disabled && { opacity: 0.5 }]}
    >
      <Text style={[styles.buttonText, secondary && { color: colors.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      autoCapitalize="none"
      {...props}
      style={[styles.input, props.style]}
    />
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ color: colors.text, fontWeight: "600", marginTop: 16 }, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={{ color: active ? "#fff" : colors.muted, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

const styles = StyleSheet.create({
  button: { backgroundColor: colors.primary, padding: 14, borderRadius: 12, alignItems: "center", marginVertical: 6 },
  buttonSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.primary },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  input: {
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: 12,
    padding: 12, marginVertical: 6, fontSize: 16, color: colors.text,
  },
  title: { fontSize: 26, fontWeight: "700", marginBottom: 12, color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border },
  chip: {
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8, marginRight: 8,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  section: { color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: 10 },
});
