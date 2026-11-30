-- Permisos de acceso para cuentas Google/Gmail
-- Permite a administradores ver todos los perfiles y otorgar/revocar rol admin.

begin;

-- Metadatos útiles para cuentas OAuth (Google)
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists proveedor text;

-- Perfil automático: soporta metadatos de Google (full_name/name/avatar_url/provider)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
  v_avatar text;
  v_proveedor text;
begin
  v_nombre := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(new.email, '@', 1),
    'Usuario'
  );
  v_avatar := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');
  v_proveedor := coalesce(
    nullif(trim(new.raw_app_meta_data ->> 'provider'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'provider'), ''),
    'email'
  );

  insert into public.profiles (id, nombre, correo, avatar_url, proveedor)
  values (
    new.id,
    v_nombre,
    coalesce(new.email, ''),
    v_avatar,
    v_proveedor
  )
  on conflict (id) do update
    set nombre = excluded.nombre,
        correo = excluded.correo,
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        proveedor = excluded.proveedor,
        updated_at = now();
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- user_roles: los administradores pueden ver y gestionar roles.
-- UPDATE es necesario porque el frontend usa upsert (INSERT ... ON CONFLICT DO UPDATE).
grant select, insert, update, delete on public.user_roles to authenticated;

drop policy if exists user_roles_admin_select on public.user_roles;
create policy user_roles_admin_select on public.user_roles
for select
to authenticated
using (public.is_admin());

drop policy if exists user_roles_admin_insert on public.user_roles;
create policy user_roles_admin_insert on public.user_roles
for insert
to authenticated
with check (public.is_admin() and role = 'admin');

drop policy if exists user_roles_admin_update on public.user_roles;
create policy user_roles_admin_update on public.user_roles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin() and role = 'admin');

drop policy if exists user_roles_admin_delete on public.user_roles;
create policy user_roles_admin_delete on public.user_roles
for delete
to authenticated
using (public.is_admin() and user_id <> (select auth.uid()));

-- Evitar que un admin se quite su propio acceso por accidente desde la UI
-- (la UI también lo valida; la política de delete lo refuerza a nivel DB).

commit;
