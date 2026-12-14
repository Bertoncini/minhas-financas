-- Regras de categoria passam a ter dois tipos:
--   DESCRIPTION: a descrição da transação começa com o trecho (como antes)
--   CATEGORY:    a categoria do banco (Pluggy) é exatamente o valor do campo pattern
alter table public.category_rules
  add column if not exists match_field text not null default 'DESCRIPTION'
    check (match_field in ('DESCRIPTION', 'CATEGORY'));

drop index if exists public.category_rules_unique;
create unique index if not exists category_rules_unique
  on public.category_rules (household_id, match_field, upper(pattern));
