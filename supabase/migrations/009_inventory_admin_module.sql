alter table public.inventory_movements
  add column if not exists observation text;
alter table public.inventory_movements
  add column if not exists request_id uuid;
create unique index if not exists inventory_movements_request_id_idx
  on public.inventory_movements(request_id) where request_id is not null;

create or replace function public.get_inventory_page(
  p_search text default null,
  p_category uuid default null,
  p_brand uuid default null,
  p_status text default 'TODOS',
  p_sort text default 'name_asc',
  p_page integer default 1,
  p_page_size integer default 10
) returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := case when p_page_size in (10,25,50,100) then p_page_size else 10 end;
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if coalesce(p_status, 'TODOS') not in ('TODOS','NORMAL','BAIXO','ZERADO') then raise exception 'invalid inventory status'; end if;
  if coalesce(p_sort, 'name_asc') not in ('name_asc','sku_asc','quantity_asc','quantity_desc','minimum_asc') then raise exception 'invalid inventory sort'; end if;

  with filtered as (
    select p.id, p.name, p.sku, p.category_id, c.name as category_name,
           p.brand_id, b.name as brand_name, p.stock_minimum,
           coalesce(i.quantity, 0) as quantity
    from public.products p
    left join public.categories c on c.id = p.category_id
    left join public.brands b on b.id = p.brand_id
    left join public.inventory i on i.product_id = p.id
    where (p_search is null or p.name ilike '%' || p_search || '%'
      or p.sku ilike '%' || p_search || '%' or lower(p.id::text) = lower(p_search))
      and (p_category is null or p.category_id = p_category)
      and (p_brand is null or p.brand_id = p_brand)
      and (p_status = 'TODOS'
        or (p_status = 'ZERADO' and coalesce(i.quantity,0) = 0)
        or (p_status = 'BAIXO' and coalesce(i.quantity,0) > 0 and coalesce(i.quantity,0) <= p.stock_minimum)
        or (p_status = 'NORMAL' and coalesce(i.quantity,0) > p.stock_minimum))
  ), summary as (
    select count(*) as products, coalesce(sum(quantity),0) as units,
           count(*) filter (where quantity > 0 and quantity <= stock_minimum) as low,
           count(*) filter (where quantity = 0) as zero
    from filtered
  ), page_rows as (
    select * from filtered
    order by
      case when p_sort = 'name_asc' then lower(name) end asc,
      case when p_sort = 'sku_asc' then lower(sku) end asc,
      case when p_sort = 'quantity_asc' then quantity end asc,
      case when p_sort = 'quantity_desc' then quantity end desc,
      case when p_sort = 'minimum_asc' then stock_minimum end asc,
      lower(name) asc, id asc
    limit v_page_size offset (v_page - 1) * v_page_size
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(page_rows)) from page_rows), '[]'::jsonb),
    'total', summary.products,
    'stats', jsonb_build_object('products',summary.products,'units',summary.units,'low',summary.low,'zero',summary.zero)
  ) into v_result from summary;
  return v_result;
end;
$$;

create or replace function public.manage_inventory(
  p_product uuid,
  p_operation text,
  p_quantity integer,
  p_reason text,
  p_observation text default null,
  p_request_id uuid default null
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_before integer;
  v_after integer;
  v_delta integer;
  v_movement text;
  v_existing jsonb;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if p_request_id is null then raise exception 'request id is required'; end if;
  perform pg_advisory_xact_lock(hashtext(p_request_id::text));
  select jsonb_build_object('product_id',product_id,'movement_type',movement_type,'quantity',quantity,
    'balance_before',balance_before,'balance_after',balance_after)
    into v_existing from public.inventory_movements where request_id=p_request_id;
  if v_existing is not null then return v_existing; end if;
  if p_operation is null or p_operation not in ('ENTRADA','SAIDA','AJUSTE') then raise exception 'invalid operation'; end if;
  if v_reason is null then raise exception 'reason is required'; end if;
  if p_quantity is null or p_quantity < 0 then raise exception 'quantity must be zero or greater'; end if;
  if p_operation in ('ENTRADA','SAIDA') and p_quantity = 0 then raise exception 'quantity must be greater than zero'; end if;
  if length(coalesce(p_observation,'')) > 2000 then raise exception 'observation is too long'; end if;
  if not exists(select 1 from public.products where id = p_product) then raise exception 'product not found'; end if;

  select quantity into v_before from public.inventory where product_id = p_product for update;
  if not found then
    insert into public.inventory(product_id, quantity) values (p_product, 0) on conflict (product_id) do nothing;
    select quantity into v_before from public.inventory where product_id = p_product for update;
  end if;

  if p_operation = 'ENTRADA' then
    v_delta := p_quantity;
    v_movement := 'ENTRADA';
  elsif p_operation = 'SAIDA' then
    v_delta := -p_quantity;
    v_movement := 'SAIDA';
  else
    v_delta := p_quantity - v_before;
    if v_delta = 0 then raise exception 'physical quantity matches current balance'; end if;
    v_movement := case when v_delta > 0 then 'AJUSTE_POSITIVO' else 'AJUSTE_NEGATIVO' end;
  end if;

  v_after := v_before + v_delta;
  if v_after < 0 then raise exception 'insufficient stock'; end if;

  update public.inventory set quantity = v_after, updated_at = now() where product_id = p_product;
  insert into public.inventory_movements(product_id,movement_type,quantity,balance_before,balance_after,reason,observation,request_id,created_by)
  values (p_product,v_movement,abs(v_delta),v_before,v_after,v_reason,nullif(btrim(p_observation),''),p_request_id,auth.uid());

  return jsonb_build_object('product_id',p_product,'movement_type',v_movement,'quantity',abs(v_delta),'balance_before',v_before,'balance_after',v_after);
end;
$$;

create or replace function public.get_inventory_history(
  p_product uuid,
  p_movement_type text default null,
  p_responsible uuid default null,
  p_date_from date default null,
  p_date_to date default null,
  p_page integer default 1,
  p_page_size integer default 10
) returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := case when p_page_size in (10,25,50) then p_page_size else 10 end;
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if not exists(select 1 from public.products where id = p_product) then raise exception 'product not found'; end if;
  if p_movement_type is not null and p_movement_type not in ('ENTRADA','SAIDA','AJUSTE_POSITIVO','AJUSTE_NEGATIVO','CANCELAMENTO') then raise exception 'invalid movement type'; end if;

  with filtered as (
    select m.id,m.product_id,p.name as product_name,p.sku,m.movement_type,m.quantity,
           m.balance_before,m.balance_after,m.reason,m.observation,m.reference_id,
           m.created_by,coalesce(pr.full_name,'Usuário indisponível') as responsible_name,m.created_at
    from public.inventory_movements m
    join public.products p on p.id=m.product_id
    left join public.profiles pr on pr.id=m.created_by
    where m.product_id=p_product
      and (p_movement_type is null or m.movement_type=p_movement_type)
      and (p_responsible is null or m.created_by=p_responsible)
      and (p_date_from is null or m.created_at >= p_date_from::timestamptz)
      and (p_date_to is null or m.created_at < (p_date_to + 1)::timestamptz)
  ), page_rows as (
    select * from filtered order by created_at desc,id desc limit v_page_size offset (v_page-1)*v_page_size
  ), authors as (
    select distinct created_by as id,responsible_name as name from filtered where created_by is not null order by responsible_name
  )
  select jsonb_build_object(
    'items',coalesce((select jsonb_agg(to_jsonb(page_rows)) from page_rows),'[]'::jsonb),
    'total',(select count(*) from filtered),
    'responsibles',coalesce((select jsonb_agg(to_jsonb(authors)) from authors),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.get_inventory_page(text,uuid,uuid,text,text,integer,integer) from public, anon;
revoke all on function public.manage_inventory(uuid,text,integer,text,text,uuid) from public, anon;
revoke all on function public.get_inventory_history(uuid,text,uuid,date,date,integer,integer) from public, anon;
grant execute on function public.get_inventory_page(text,uuid,uuid,text,text,integer,integer) to authenticated;
grant execute on function public.manage_inventory(uuid,text,integer,text,text,uuid) to authenticated;
grant execute on function public.get_inventory_history(uuid,text,uuid,date,date,integer,integer) to authenticated;
