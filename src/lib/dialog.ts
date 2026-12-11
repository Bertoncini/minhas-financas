import { Alert as NativeAlert, AlertButton, Platform } from "react-native";

/**
 * Mesma assinatura do Alert do React Native. No celular usa o diálogo nativo.
 * Na web (onde o Alert do RN não faz nada) usa alert/confirm do navegador.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== "web") {
      NativeAlert.alert(title, message, buttons);
      return;
    }
    const text = message ? `${title}\n\n${message}` : title;
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    const cancel = buttons.find((b) => b.style === "cancel");
    const action = buttons.find((b) => b !== cancel);
    if (window.confirm(text)) action?.onPress?.();
    else cancel?.onPress?.();
  },
};
