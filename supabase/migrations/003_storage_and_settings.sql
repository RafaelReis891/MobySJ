insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do update set public = true;

drop policy if exists "public product image read" on storage.objects;
drop policy if exists "admins upload product images" on storage.objects;
drop policy if exists "admins delete product images" on storage.objects;
create policy "public product image read" on storage.objects for select using (bucket_id = 'product-images');
create policy "admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.current_role() = 'ADMINISTRADOR');
create policy "admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.current_role() = 'ADMINISTRADOR');

alter table public.settings enable row level security;
drop policy if exists "public read store settings" on public.settings;
drop policy if exists "admins manage store settings" on public.settings;
create policy "public read store settings" on public.settings for select using (key = 'store' or public.current_role() is not null);
create policy "admins manage store settings" on public.settings for all using (public.current_role() = 'ADMINISTRADOR') with check (public.current_role() = 'ADMINISTRADOR');

drop policy if exists "staff update sales" on public.sales;
create policy "staff update sales" on public.sales for update using (public.current_role() is not null) with check (public.current_role() is not null);
