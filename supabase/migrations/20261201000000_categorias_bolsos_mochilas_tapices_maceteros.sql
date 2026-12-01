-- Reemplaza las categorías de productos por el nuevo catálogo:
-- Bolsos, Mochilas, Tapices, Maceteros.

begin;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'product_category_new') then
    create type public.product_category_new as enum ('Bolsos', 'Mochilas', 'Tapices', 'Maceteros');
  end if;
end $$;

-- Convierte los valores existentes al nuevo catálogo. Si no había productos,
-- la tabla queda igual y solo cambia el tipo de la columna.
alter table public.products
  alter column categoria type public.product_category_new
  using (
    case categoria::text
      when 'Bordados' then 'Tapices'
      when 'Accesorios' then 'Bolsos'
      when 'Uniformes' then 'Mochilas'
      else 'Bolsos'
    end
  )::public.product_category_new;

drop type public.product_category;

alter type public.product_category_new rename to product_category;

commit;
