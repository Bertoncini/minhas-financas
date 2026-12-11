import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { setHiddenFlag } from "./privacyState";

const KEY = "hideValues";

interface PrivacyValue {
  hidden: boolean;
  toggle: () => void;
}

const Ctx = createContext<PrivacyValue>({ hidden: true, toggle: () => {} });

/** Guarda a escolha de esconder valores. Quem chama usePrivacy() é redesenhado ao alternar. */
export function PrivacyProvider({ children }: { children: ReactNode }) {
  // null = ainda lendo a preferência salva; nesse intervalo os valores ficam escondidos.
  const [stored, setStored] = useState<boolean | null>(null);
  const hidden = stored ?? true;
  // Atualiza antes de os filhos desenharem, para brl() já usar o valor novo.
  setHiddenFlag(hidden);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setStored(v === "1"))
      .catch(() => setStored(false));
  }, []);

  const toggle = useCallback(() => {
    setStored((prev) => {
      const next = !(prev ?? true);
      AsyncStorage.setItem(KEY, next ? "1" : "0").catch(() => {});
      return next;
    });
  }, []);

  return <Ctx.Provider value={{ hidden, toggle }}>{children}</Ctx.Provider>;
}

export const usePrivacy = () => useContext(Ctx);
