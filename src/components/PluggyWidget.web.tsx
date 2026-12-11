import { useEffect } from "react";

interface Props {
  token: string | null;
  includeSandbox?: boolean;
  onSuccess: (itemId: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

const SCRIPT_SRC = "https://cdn.pluggy.ai/pluggy-connect/v2/pluggy-connect.js";

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if ((window as any).PluggyConnect) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = SCRIPT_SRC;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => {
        scriptPromise = null;
        reject(new Error("script load failed"));
      };
      document.head.appendChild(el);
    });
  }
  return scriptPromise;
}

/** Widget do Pluggy na web: script oficial do Pluggy, que abre o próprio modal. */
export function PluggyWidget({ token, includeSandbox, onSuccess, onError, onClose }: Props) {
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let instance: any = null;
    loadScript()
      .then(() => {
        if (cancelled) return;
        const Connect = (window as any).PluggyConnect;
        instance = new Connect({
          connectToken: token,
          includeSandbox,
          onSuccess: (data: { item: { id: string } }) => onSuccess(data.item.id),
          onError: (err: { message?: string }) => onError(err?.message ?? "Erro na conexão"),
          onClose,
        });
        instance.init();
      })
      .catch(() => onError("Não foi possível carregar o widget do Pluggy."));
    return () => {
      cancelled = true;
      try {
        instance?.destroy?.();
      } catch {
        // o widget pode já estar fechado
      }
    };
    // O widget é criado uma vez por token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return null;
}
