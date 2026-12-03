-- Permissões para administradores gerenciarem imagens e especificações dos produtos.
-- Execute este arquivo no Supabase SQL Editor depois das migrations anteriores.

alter table public.product_images enable row level security;
alter table public.product_specifications enable row level security;

drop policy if exists "admins manage product images" on public.product_images;
drop policy if exists "admins manage product specifications" on public.product_specifications;

create policy "admins manage product images"
on public.product_images
for all
to authenticated
using (public.current_role() = 'ADMINISTRADOR')
with check (public.current_role() = 'ADMINISTRADOR');

create policy "admins manage product specifications"
on public.product_specifications
for all
to authenticated
using (public.current_role() = 'ADMINISTRADOR')
with check (public.current_role() = 'ADMINISTRADOR');
