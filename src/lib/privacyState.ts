// Estado simples lido por brl() para mascarar valores. Atualizado pelo PrivacyProvider.
let hidden = true; // até carregar a preferência salva, esconde (evita mostrar valores por um instante)

export const isHidden = () => hidden;
export const setHiddenFlag = (value: boolean) => {
  hidden = value;
};

export const MASK = "••••";
