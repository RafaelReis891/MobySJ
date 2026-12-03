create or replace function public.get_sales_admin_options()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  select jsonb_build_object(
    'statuses', (select coalesce(jsonb_agg(to_jsonb(status_value) order by status_value), '[]'::jsonb)
      from (select unnest(enum_range(null::public.sale_status))::text as status_value) as statuses),
    'payment_methods', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name), '[]'::jsonb)
      from public.payment_methods),
    'sellers', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',full_name,'role',role::text) order by full_name), '[]'::jsonb)
      from public.profiles)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_sales_admin_page(
  p_search text default null,
  p_status text default null,
  p_payment_method uuid default null,
  p_seller uuid default null,
  p_date_from timestamptz default null,
  p_date_to_exclusive timestamptz default null,
  p_min_total numeric default null,
  p_max_total numeric default null,
  p_sort text default 'created_at',
  p_direction text default 'desc',
  p_page integer default 1,
  p_page_size integer default 10
) returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_page integer := greatest(coalesce(p_page,1),1);
  v_page_size integer := case when p_page_size in (10,25,50,100) then p_page_size else 10 end;
  v_search text := nullif(btrim(p_search),'');
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if p_status is not null and not exists (
    select 1 from unnest(enum_range(null::public.sale_status)) as allowed(status_value) where status_value::text=p_status
  ) then raise exception 'invalid sale status'; end if;
  if p_sort not in ('created_at','total','code') then raise exception 'invalid sale sort'; end if;
  if p_direction not in ('asc','desc') then raise exception 'invalid sort direction'; end if;
  if p_min_total < 0 or p_max_total < 0 then raise exception 'sale value cannot be negative'; end if;
  if p_min_total is not null and p_max_total is not null and p_min_total>p_max_total then raise exception 'minimum total exceeds maximum total'; end if;
  if p_date_from is not null and p_date_to_exclusive is not null and p_date_from>=p_date_to_exclusive then raise exception 'invalid sale date range'; end if;

  with filtered as (
    select s.id,s.code,s.status::text as status,s.subtotal,s.discount,s.total,s.notes,
           s.cancelled_reason,s.cancelled_by,s.cancelled_at,s.created_at,
           s.customer_id,s.seller_id,s.payment_method_id,
           c.full_name as customer_name,c.email as customer_email,c.phone as customer_phone,
           pr.full_name as seller_name,pr.role::text as seller_role,pm.name as payment_name
    from public.sales s
    join public.customers c on c.id=s.customer_id
    left join public.profiles pr on pr.id=s.seller_id
    left join public.payment_methods pm on pm.id=s.payment_method_id
    where (v_search is null or s.code ilike '%'||v_search||'%'
      or c.full_name ilike '%'||v_search||'%' or coalesce(c.email,'') ilike '%'||v_search||'%'
      or c.phone ilike '%'||v_search||'%' or coalesce(pr.full_name,'') ilike '%'||v_search||'%'
      or lower(s.id::text)=lower(v_search) or lower(c.id::text)=lower(v_search)
      or (s.seller_id is not null and lower(s.seller_id::text)=lower(v_search)))
      and (p_status is null or s.status::text=p_status)
      and (p_payment_method is null or s.payment_method_id=p_payment_method)
      and (p_seller is null or s.seller_id=p_seller)
      and (p_date_from is null or s.created_at>=p_date_from)
      and (p_date_to_exclusive is null or s.created_at<p_date_to_exclusive)
      and (p_min_total is null or s.total>=p_min_total)
      and (p_max_total is null or s.total<=p_max_total)
  ), summary as (
    select count(*) as total,
           count(*) filter (where status='CONFIRMADA') as confirmed_count,
           coalesce(sum(total) filter (where status='CONFIRMADA'),0) as confirmed_revenue,
           case when count(*) filter (where status='CONFIRMADA')=0 then 0
             else coalesce(sum(total) filter (where status='CONFIRMADA'),0)
               / (count(*) filter (where status='CONFIRMADA')) end as average_ticket
    from filtered
  ), page_rows as (
    select * from filtered
    order by
      case when p_sort='created_at' and p_direction='asc' then created_at end asc,
      case when p_sort='created_at' and p_direction='desc' then created_at end desc,
      case when p_sort='total' and p_direction='asc' then total end asc,
      case when p_sort='total' and p_direction='desc' then total end desc,
      case when p_sort='code' and p_direction='asc' then lower(code) end asc,
      case when p_sort='code' and p_direction='desc' then lower(code) end desc,
      created_at desc,id desc
    limit v_page_size offset (v_page-1)*v_page_size
  )
  select jsonb_build_object(
    'items',coalesce((select jsonb_agg(to_jsonb(page_rows)) from page_rows),'[]'::jsonb),
    'total',summary.total,
    'stats',jsonb_build_object(
      'total',summary.total,
      'confirmed_count',summary.confirmed_count,
      'confirmed_revenue',summary.confirmed_revenue,
      'pending_count',0,
      'average_ticket',summary.average_ticket
    )
  ) into v_result from summary;
  return v_result;
end;
$$;

create or replace function public.get_sale_admin_details(p_sale uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  select jsonb_build_object(
    'id',s.id,'code',s.code,'status',s.status::text,'subtotal',s.subtotal,'discount',s.discount,'total',s.total,
    'notes',s.notes,'cancelled_reason',s.cancelled_reason,'cancelled_at',s.cancelled_at,
    'created_at',s.created_at,
    'customer',jsonb_build_object('id',c.id,'name',c.full_name,'email',c.email,'phone',c.phone,'whatsapp',c.whatsapp),
    'seller',case when pr.id is null then null else jsonb_build_object('id',pr.id,'name',pr.full_name,'role',pr.role::text) end,
    'cancelled_by',case when cp.id is null then null else cp.full_name end,
    'payment_method',case when pm.id is null then null else jsonb_build_object('id',pm.id,'name',pm.name) end,
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',si.id,'product_id',si.product_id,'name',si.product_name,'sku',si.sku,
      'quantity',si.quantity,'unit_price',si.unit_price,'discount',si.discount,'total',si.total
    ) order by si.id) from public.sale_items si where si.sale_id=s.id),'[]'::jsonb)
  ) into v_result
  from public.sales s
  join public.customers c on c.id=s.customer_id
  left join public.profiles pr on pr.id=s.seller_id
  left join public.profiles cp on cp.id=s.cancelled_by
  left join public.payment_methods pm on pm.id=s.payment_method_id
  where s.id=p_sale;
  if v_result is null then raise exception 'sale not found'; end if;
  return v_result;
end;
$$;

revoke all on function public.get_sales_admin_options() from public,anon;
revoke all on function public.get_sales_admin_page(text,text,uuid,uuid,timestamptz,timestamptz,numeric,numeric,text,text,integer,integer) from public,anon;
revoke all on function public.get_sale_admin_details(uuid) from public,anon;
grant execute on function public.get_sales_admin_options() to authenticated;
grant execute on function public.get_sales_admin_page(text,text,uuid,uuid,timestamptz,timestamptz,numeric,numeric,text,text,integer,integer) to authenticated;
grant execute on function public.get_sale_admin_details(uuid) to authenticated;
