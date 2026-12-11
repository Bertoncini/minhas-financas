-- Compras em moeda estrangeira: o Pluggy envia o valor na moeda original (amount)
-- e, quando o banco informa, o valor convertido para a moeda da conta.
alter table public.transactions
  add column if not exists currency_code text,
  add column if not exists amount_in_account_currency numeric(14,2);
