-- Esquema inicial: grupo (casal), conexões Pluggy, contas e transações.

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
-- Um usuário pertence a um único grupo (simplifica o app).
create unique index household_members_one_per_user on public.household_members(user_id);

create table public.pluggy_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null unique,
  connector_name text,
  status text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pluggy_item_id uuid not null references public.pluggy_items(id) on delete cascade,
  pluggy_id text not null unique,
  type text not null,            -- BANK | CREDIT
  subtype text,
  name text not null,
  balance numeric(14,2),
  currency text default 'BRL'
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  pluggy_id text not null unique,
  description text,
  amount numeric(14,2) not null, -- valor como vem do Pluggy
  type text not null,            -- DEBIT (saída) | CREDIT (entrada)
  date timestamptz not null,
  category text,
  status text
);
create index transactions_household_date on public.transactions(household_id, date desc);

-- Helpers (security definer evita recursão de RLS).
create or replace function public.is_member(hid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = hid and user_id = auth.uid());
$$;

create or replace function public.create_household(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into households(name, created_by) values (p_name, auth.uid()) returning id into hid;
  insert into household_members(household_id, user_id, display_name) values (hid, auth.uid(), p_display_name);
  return hid;
end $$;

create or replace function public.join_household(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id into hid from households where invite_code = upper(trim(p_code));
  if hid is null then raise exception 'invalid invite code'; end if;
  insert into household_members(household_id, user_id, display_name) values (hid, auth.uid(), p_display_name);
  return hid;
end $$;

revoke all on function public.create_household(text, text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;

-- RLS
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.pluggy_items enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;

create policy "membros leem o grupo" on public.households
  for select using (public.is_member(id));
create policy "membros leem membros" on public.household_members
  for select using (public.is_member(household_id));
create policy "membros leem conexões" on public.pluggy_items
  for select using (public.is_member(household_id));
create policy "dono remove a própria conexão" on public.pluggy_items
  for delete using (owner_id = auth.uid());
create policy "membros leem contas" on public.accounts
  for select using (public.is_member(household_id));
create policy "membros leem transações" on public.transactions
  for select using (public.is_member(household_id));
-- Escrita em items/accounts/transactions é feita só pelas Edge Functions (service role).
