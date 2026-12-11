-- Contas fixas (água, luz, escola...) e baixas manuais.
-- A baixa automática é calculada no app comparando transações com o trecho da conta.

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  pattern text,
  expected_amount numeric(14,2),
  due_day int not null check (due_day between 1 and 31),
  frequency text not null default 'MONTHLY' check (frequency in ('MONTHLY', 'YEARLY')),
  due_month int check (due_month between 1 and 12),
  active boolean not null default true,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check (frequency <> 'YEARLY' or due_month is not null)
);

create table if not exists public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  period text not null, -- 'YYYY-MM' (mensal) ou 'YYYY' (anual)
  amount numeric(14,2),
  paid_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique (bill_id, period)
);

alter table public.bills enable row level security;
alter table public.bill_payments enable row level security;

create policy "membros leem contas fixas" on public.bills
  for select using (public.is_member(household_id));
create policy "membros criam contas fixas" on public.bills
  for insert with check (public.is_member(household_id));
create policy "membros editam contas fixas" on public.bills
  for update using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "membros removem contas fixas" on public.bills
  for delete using (public.is_member(household_id));

create policy "membros leem baixas" on public.bill_payments
  for select using (public.is_member(household_id));
create policy "membros criam baixas" on public.bill_payments
  for insert with check (
    public.is_member(household_id)
    and exists (select 1 from public.bills b where b.id = bill_id and b.household_id = bill_payments.household_id)
  );
create policy "membros removem baixas" on public.bill_payments
  for delete using (public.is_member(household_id));
