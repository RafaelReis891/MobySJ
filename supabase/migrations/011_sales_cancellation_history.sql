create table if not exists public.sale_history (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  previous_status public.sale_status not null,
  new_status public.sale_status not null,
  reason text not null,
  changed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists sale_history_sale_created_idx
  on public.sale_history(sale_id, created_at desc);

alter table public.sale_history enable row level security;
drop policy if exists "staff read sale history" on public.sale_history;
create policy "staff read sale history" on public.sale_history
  for select using (public.current_role() is not null);
revoke all on public.sale_history from public, anon;
grant select on public.sale_history to authenticated;

create or replace function public.cancel_sale(p_sale uuid, p_reason text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_status public.sale_status;
  v_reason text := nullif(btrim(p_reason), '');
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if v_reason is null then raise exception 'cancellation reason is required'; end if;
  if length(v_reason) > 2000 then raise exception 'cancellation reason is too long'; end if;

  select status into v_status from public.sales where id = p_sale for update;
  if not found then raise exception 'sale not found'; end if;
  if v_status <> 'CONFIRMADA' then raise exception 'only confirmed sales can be cancelled'; end if;

  update public.sales
    set status = 'CANCELADA', cancelled_reason = v_reason,
        cancelled_by = auth.uid(), cancelled_at = now()
    where id = p_sale;

  insert into public.sale_history(sale_id, previous_status, new_status, reason, changed_by)
    values (p_sale, v_status, 'CANCELADA', v_reason, auth.uid())
    returning jsonb_build_object(
      'id', id, 'sale_id', sale_id, 'previous_status', previous_status::text,
      'new_status', new_status::text, 'reason', reason, 'changed_by', changed_by,
      'created_at', created_at
    ) into v_result;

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

revoke all on function public.cancel_sale(uuid,text) from public, anon;
grant execute on function public.cancel_sale(uuid,text) to authenticated;
revoke all on function public.get_sale_admin_details(uuid) from public, anon;
grant execute on function public.get_sale_admin_details(uuid) to authenticated;
