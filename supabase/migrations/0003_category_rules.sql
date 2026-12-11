-- Categoria personalizada: por transação (category_override) e por regra (trecho da descrição).

alter table public.transactions add column if not exists category_override text;

create table if not exists public.category_rules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  pattern text not null check (length(trim(pattern)) > 0),
  category text not null check (length(trim(category)) > 0),
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists category_rules_unique on public.category_rules (household_id, upper(pattern));

alter table public.category_rules enable row level security;

create policy "membros leem regras" on public.category_rules
  for select using (public.is_member(household_id));
create policy "membros criam regras" on public.category_rules
  for insert with check (public.is_member(household_id));
create policy "membros editam regras" on public.category_rules
  for update using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "membros removem regras" on public.category_rules
  for delete using (public.is_member(household_id));

-- Só a categoria pode ser alterada pelo app, e apenas em transações do próprio grupo.
create or replace function public.set_transaction_category(p_tx uuid, p_category text)
returns void language sql security definer set search_path = public as $$
  update transactions
     set category_override = nullif(trim(p_category), '')
   where id = p_tx and public.is_member(household_id);
$$;

revoke all on function public.set_transaction_category(uuid, text) from public, anon;
grant execute on function public.set_transaction_category(uuid, text) to authenticated;
