-- Guarda a variação e o adicional como snapshot em cada item vendido.
alter table public.sale_items
  add column if not exists product_color_id uuid
    references public.product_colors(id) on delete set null,
  add column if not exists product_color_name text,
  add column if not exists color_additional_price numeric(12,2) not null default 0
    check (color_additional_price >= 0);

-- A RPC valida a variação e calcula o preço no banco; valores enviados pelo
-- navegador nunca são usados como fonte do preço ou do adicional.
create or replace function public.register_sale(
  p_customer uuid,
  p_seller uuid,
  p_payment uuid,
  p_items jsonb,
  p_discount numeric default 0,
  p_lead uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale uuid;
  v_item jsonb;
  v_product_id uuid;
  v_product_name text;
  v_sku text;
  v_stock integer;
  v_quantity integer;
  v_price numeric;
  v_promotional_price numeric;
  v_base_price numeric;
  v_color_id uuid;
  v_color_name text;
  v_color_additional_price numeric := 0;
  v_unit_price numeric;
  v_subtotal numeric := 0;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'sale must contain at least one item';
  end if;

  insert into public.sales(customer_id,seller_id,payment_method_id,lead_id,subtotal,discount,total)
  values(p_customer,p_seller,p_payment,p_lead,0,p_discount,0)
  returning id into v_sale;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity <= 0 then raise exception 'quantity must be greater than zero'; end if;

    select quantity into v_stock
    from public.inventory
    where product_id = v_product_id
    for update;
    if coalesce(v_stock,0) < v_quantity then raise exception 'insufficient stock'; end if;

    select name, sku, price, promotional_price
      into v_product_name, v_sku, v_price, v_promotional_price
    from public.products
    where id = v_product_id;
    if not found then raise exception 'product not found'; end if;

    v_base_price := case
      when v_promotional_price is not null and v_promotional_price > 0 then v_promotional_price
      when v_price is not null and v_price > 0 then v_price
      else null
    end;
    if v_base_price is null then raise exception 'product has no valid price'; end if;

    v_color_id := nullif(v_item->>'product_color_id','')::uuid;
    v_color_name := null;
    v_color_additional_price := 0;
    if v_color_id is not null then
      select name, additional_price
        into v_color_name, v_color_additional_price
      from public.product_colors
      where id = v_color_id and product_id = v_product_id and is_active
      for share;
      if not found then raise exception 'selected product color is unavailable'; end if;
    elsif exists (
      select 1 from public.product_colors
      where product_id = v_product_id and is_active
    ) then
      raise exception 'product color is required';
    end if;

    v_unit_price := v_base_price + coalesce(v_color_additional_price,0);
    insert into public.sale_items(
      sale_id,product_id,product_name,sku,quantity,unit_price,discount,total,
      product_color_id,product_color_name,color_additional_price
    ) values (
      v_sale,v_product_id,v_product_name,v_sku,v_quantity,v_unit_price,0,
      v_quantity*v_unit_price,v_color_id,v_color_name,coalesce(v_color_additional_price,0)
    );

    update public.inventory
    set quantity = quantity - v_quantity, updated_at = now()
    where product_id = v_product_id;

    insert into public.inventory_movements(
      product_id,movement_type,quantity,balance_before,balance_after,reason,reference_id,created_by
    ) values (
      v_product_id,'SAIDA',v_quantity,v_stock,v_stock-v_quantity,'Venda',v_sale,auth.uid()
    );
    v_subtotal := v_subtotal + v_quantity*v_unit_price;
  end loop;

  update public.sales
  set subtotal = v_subtotal, total = v_subtotal-p_discount
  where id = v_sale;
  return v_sale;
end;
$$;

create or replace function public.get_sale_admin_details(p_sale uuid)
returns jsonb
language plpgsql
stable
security definer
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
      'quantity',si.quantity,'unit_price',si.unit_price,'discount',si.discount,'total',si.total,
      'product_color_id',si.product_color_id,'color_name',si.product_color_name,
      'color_additional_price',si.color_additional_price
    ) order by si.id) from public.sale_items si where si.sale_id=s.id),'[]'::jsonb),
    'history',coalesce((select jsonb_agg(jsonb_build_object(
      'id',h.id,'previous_status',h.previous_status::text,'new_status',h.new_status::text,
      'reason',h.reason,'created_at',h.created_at,'changed_by',coalesce(hp.full_name,'Usuário indisponível')
    ) order by h.created_at desc,h.id desc)
      from public.sale_history h left join public.profiles hp on hp.id=h.changed_by
      where h.sale_id=s.id),'[]'::jsonb)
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

revoke all on function public.register_sale(uuid,uuid,uuid,jsonb,numeric,uuid) from public, anon;
grant execute on function public.register_sale(uuid,uuid,uuid,jsonb,numeric,uuid) to authenticated;
revoke all on function public.get_sale_admin_details(uuid) from public, anon;
grant execute on function public.get_sale_admin_details(uuid) to authenticated;

notify pgrst, 'reload schema';
