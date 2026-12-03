create or replace function public.adjust_inventory(p_product uuid, p_delta integer, p_reason text default 'Ajuste manual') returns integer language plpgsql security definer set search_path=public as $$
declare before_qty integer; after_qty integer; movement text;
begin
  if public.current_role() is null then raise exception 'not authorized'; end if;
  select quantity into before_qty from public.inventory where product_id=p_product for update;
  if before_qty is null then before_qty:=0; insert into public.inventory(product_id,quantity) values(p_product,0); end if;
  after_qty:=before_qty+p_delta; if after_qty<0 then raise exception 'insufficient stock'; end if;
  update public.inventory set quantity=after_qty,updated_at=now() where product_id=p_product;
  movement:=case when p_delta>=0 then 'AJUSTE_POSITIVO' else 'AJUSTE_NEGATIVO' end;
  insert into public.inventory_movements(product_id,movement_type,quantity,balance_before,balance_after,reason,created_by) values(p_product,movement,abs(p_delta),before_qty,after_qty,p_reason,auth.uid());
  return after_qty;
end; $$;
