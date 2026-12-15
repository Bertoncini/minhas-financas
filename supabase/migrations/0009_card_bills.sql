-- Faturas dos cartões (Pluggy GET /bills). O vencimento define o mês em que a compra é paga.
create table if not exists public.card_bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  pluggy_id text not null unique,
  due_date date not null,
  closing_date date,
  total_amount numeric(14,2),
  minimum_payment numeric(14,2),
  updated_at timestamptz not null default now()
);
create index if not exists card_bills_account on public.card_bills(account_id, due_date desc);

alter table public.card_bills enable row level security;

create policy "membros leem faturas" on public.card_bills
  for select using (public.is_member(household_id));
-- Escrita só pelas Edge Functions (service role).
