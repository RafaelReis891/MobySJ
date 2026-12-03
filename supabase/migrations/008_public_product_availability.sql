-- Public catalog access to a boolean availability signal without exposing inventory quantities.
create or replace function public.get_public_product_availability(p_product_id uuid default null)
returns table (product_id uuid, is_available boolean)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id, coalesce(i.quantity > 0, false)
  from public.products as p
  left join public.inventory as i on i.product_id = p.id
  where p.is_active is true
    and p.is_published is true
    and (p_product_id is null or p.id = p_product_id);
$function$;

alter function public.get_public_product_availability(uuid) owner to postgres;

revoke all on function public.get_public_product_availability(uuid) from public, anon, authenticated;
grant execute on function public.get_public_product_availability(uuid) to anon, authenticated;
