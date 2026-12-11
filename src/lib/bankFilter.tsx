import { createContext, useContext } from "react";

export interface BankOption {
  id: string; // id da conexão (pluggy_items.id)
  label: string; // nome do banco
  owner_id: string;
}

interface BankFilterValue {
  banks: BankOption[]; // bancos visíveis para o filtro de pessoa atual
  bank: string; // "ALL" ou id da conexão
  setBank: (id: string) => void;
}

export const BankFilterContext = createContext<BankFilterValue>({ banks: [], bank: "ALL", setBank: () => {} });

export const useBankFilter = () => useContext(BankFilterContext);
