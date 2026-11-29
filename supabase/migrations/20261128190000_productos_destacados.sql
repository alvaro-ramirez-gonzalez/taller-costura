alter table public.products
  add column if not exists destacado boolean;

update public.products
set destacado = false
where destacado is null;

alter table public.products
  alter column destacado set default false,
  alter column destacado set not null;

create index if not exists products_estado_destacado_created_at_idx
  on public.products (estado, destacado, created_at desc);
