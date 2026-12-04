-- Repõe apenas o estoque registrado como baixado pela venda.
-- A alteração de estoque, os movimentos, o status e o histórico ficam na
-- mesma transação da chamada cancel_sale.
create or replace function public.cancel_sale(p_sale uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status public.sale_status;
  v_sale_code text;
  v_reason text := nullif(btrim(p_reason), '');
  v_item record;
  v_sold_quantity integer;
  v_returned_quantity integer;
  v_quantity_to_return integer;
  v_balance_before integer;
  v_balance_after integer;
  v_result jsonb;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  if v_reason is null then raise exception 'cancellation reason is required'; end if;
  if length(v_reason) > 2000 then raise exception 'cancellation reason is too long'; end if;

  -- Serializa tentativas repetidas de cancelar a mesma venda.
  select status, code into v_status, v_sale_code
  from public.sales
  where id = p_sale
  for update;
  if not found then raise exception 'sale not found'; end if;
  if v_status <> 'CONFIRMADA' then raise exception 'only confirmed sales can be cancelled'; end if;

  -- A saída da RPC register_sale usa reference_id = id da venda.
  -- Sem uma saída correspondente, a venda não causou baixa e nada é reposto.
  for v_item in
    select product_id, sum(quantity)::integer as sale_quantity
    from public.sale_items
    where sale_id = p_sale
    group by product_id
    order by product_id
  loop
    select coalesce(sum(quantity), 0)::integer into v_sold_quantity
    from public.inventory_movements
    where product_id = v_item.product_id
      and reference_id = p_sale
      and movement_type = 'SAIDA';

    select coalesce(sum(quantity), 0)::integer into v_returned_quantity
    from public.inventory_movements
    where product_id = v_item.product_id
      and reference_id = p_sale
      and movement_type = 'CANCELAMENTO';

    v_quantity_to_return := greatest(
      least(v_item.sale_quantity, v_sold_quantity) - v_returned_quantity,
      0
    );

    if v_quantity_to_return > 0 then
      select quantity into v_balance_before
      from public.inventory
      where product_id = v_item.product_id
      for update;

      if not found then
        insert into public.inventory(product_id, quantity, updated_at)
        values (v_item.product_id, 0, now())
        on conflict (product_id) do nothing;

        select quantity into v_balance_before
        from public.inventory
        where product_id = v_item.product_id
        for update;
      end if;

      v_balance_before := coalesce(v_balance_before, 0);
      v_balance_after := v_balance_before + v_quantity_to_return;

      update public.inventory
      set quantity = v_balance_after, updated_at = now()
      where product_id = v_item.product_id;

      insert into public.inventory_movements(
        product_id, movement_type, quantity, balance_before, balance_after,
        reason, reference_id, created_by
      ) values (
        v_item.product_id, 'CANCELAMENTO', v_quantity_to_return,
        v_balance_before, v_balance_after,
        format('Cancelamento da venda %s: %s', v_sale_code, v_reason),
        p_sale, auth.uid()
      );
    end if;
  end loop;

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

revoke all on function public.cancel_sale(uuid, text) from public, anon;
grant execute on function public.cancel_sale(uuid, text) to authenticated;

notify pgrst, 'reload schema';
