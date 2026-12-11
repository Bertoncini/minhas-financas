-- Dados do cartão de crédito para a tela de contas.
alter table public.accounts
  add column if not exists credit_limit numeric(14,2),
  add column if not exists available_credit numeric(14,2),
  add column if not exists due_date date,
  add column if not exists close_date date;
