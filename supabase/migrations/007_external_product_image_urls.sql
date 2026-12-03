-- Imagens externas usam public_url e não possuem objeto no Storage.
alter table public.product_images
  alter column storage_path drop not null;

alter table public.product_images
  add constraint product_images_public_url_http_check
  check (public_url ~* '^https?://');
