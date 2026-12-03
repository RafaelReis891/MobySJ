create table if not exists public.admin_allowlist (email text primary key, role public.user_role not null default 'ADMINISTRADOR', created_at timestamptz not null default now());
alter table public.admin_allowlist enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.product_images enable row level security;
alter table public.product_specifications enable row level security;
revoke all on public.admin_allowlist from anon, authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare requested_role public.user_role;
begin
  select role into requested_role from public.admin_allowlist where lower(email)=lower(new.email);
  if requested_role is null then requested_role := 'VENDEDOR'; end if;
  insert into public.profiles(id, full_name, role) values(new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), requested_role) on conflict (id) do update set full_name=excluded.full_name, role=excluded.role;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

drop policy if exists "users read own profile" on public.profiles;
drop policy if exists "admins read profiles" on public.profiles;
drop policy if exists "admins manage categories" on public.categories;
drop policy if exists "admins manage brands" on public.brands;
drop policy if exists "staff manage inventory" on public.inventory;
create policy "users read own profile" on public.profiles for select using (id=auth.uid());
create policy "admins read profiles" on public.profiles for select using (public.current_role()='ADMINISTRADOR');
create policy "admins manage categories" on public.categories for all using (public.current_role()='ADMINISTRADOR') with check (public.current_role()='ADMINISTRADOR');
create policy "admins manage brands" on public.brands for all using (public.current_role()='ADMINISTRADOR') with check (public.current_role()='ADMINISTRADOR');
create policy "staff manage inventory" on public.inventory for all using (public.current_role() is not null) with check (public.current_role() is not null);

-- Substitua pelo e-mail real antes de criar o primeiro usuário no Authentication.
-- insert into public.admin_allowlist(email) values ('admin@seudominio.com') on conflict (email) do nothing;
