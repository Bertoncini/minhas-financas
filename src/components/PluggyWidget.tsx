import { Modal } from "react-native";
import { PluggyConnect } from "react-native-pluggy-connect";

interface Props {
  token: string | null;
  includeSandbox?: boolean;
  onSuccess: (itemId: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

/** Widget do Pluggy no celular (Android/iOS): WebView dentro de um Modal. */
export function PluggyWidget({ token, includeSandbox, onSuccess, onError, onClose }: Props) {
  return (
    <Modal visible={!!token} animationType="slide" onRequestClose={onClose}>
      {token && (
        <PluggyConnect
          connectToken={token}
          includeSandbox={includeSandbox}
          onSuccess={({ item }) => onSuccess(item.id)}
          onError={(err) => onError(err.message)}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
