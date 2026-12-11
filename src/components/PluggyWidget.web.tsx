import { useEffect } from "react";
import { PluggyConnect } from "pluggy-connect-sdk";

interface Props {
  token: string | null;
  includeSandbox?: boolean;
  onSuccess: (itemId: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

/** Widget do Pluggy na web: SDK oficial (pluggy-connect-sdk), que abre o próprio modal. */
export function PluggyWidget({ token, includeSandbox, onSuccess, onError, onClose }: Props) {
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const widget = new PluggyConnect({
      connectToken: token,
      includeSandbox,
      onSuccess: ({ item }) => onSuccess(item.id),
      onError: (err) => onError(err?.message ?? "Erro na conexão"),
      onClose,
    });
    widget.init().catch((e: unknown) => {
      if (!cancelled) onError(e instanceof Error ? e.message : "Não foi possível abrir o widget do Pluggy.");
    });
    return () => {
      cancelled = true;
      widget.destroy().catch(() => {
        // o widget pode já estar fechado
      });
    };
    // O widget é criado uma vez por token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return null;
}
