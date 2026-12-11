-- Apelido de cada conexão (o Meu Pluggy sempre devolve o nome "MeuPluggy").
alter table public.pluggy_items add column if not exists display_name text;

create or replace function public.rename_pluggy_item(p_id uuid, p_name text)
returns void language sql security definer set search_path = public as $$
  update pluggy_items
     set display_name = nullif(trim(p_name), '')
   where id = p_id and owner_id = auth.uid();
$$;

revoke all on function public.rename_pluggy_item(uuid, text) from public, anon;
grant execute on function public.rename_pluggy_item(uuid, text) to authenticated;
