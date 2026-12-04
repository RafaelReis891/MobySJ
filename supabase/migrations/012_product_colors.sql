-- Variações de cor sem alterar produtos ou imagens já cadastrados.
create table if not exists public.product_colors (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  hex_code text not null check (hex_code ~ '^#[0-9A-Fa-f]{6}$'),
  image_url text,
  additional_price numeric(12,2) not null default 0 check (additional_price >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint product_colors_image_url_http_check
    check (image_url is null or image_url ~* '^https?://')
);

create index if not exists product_colors_product_active_order_idx
  on public.product_colors (product_id, is_active, sort_order, id);

create unique index if not exists product_colors_product_name_unique
  on public.product_colors (product_id, lower(name));

alter table public.product_colors enable row level security;

drop policy if exists "public read active product colors" on public.product_colors;
create policy "public read active product colors"
  on public.product_colors for select
  using (
    is_active and exists (
      select 1 from public.products
      where products.id = product_colors.product_id
        and products.is_active and products.is_published
    )
  );

drop policy if exists "admins manage product colors" on public.product_colors;
create policy "admins manage product colors"
  on public.product_colors for all to authenticated
  using (public.current_role() = 'ADMINISTRADOR')
  with check (public.current_role() = 'ADMINISTRADOR');

notify pgrst, 'reload schema';
