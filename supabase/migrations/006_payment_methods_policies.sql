-- Permissões administrativas para formas de pagamento.

alter table public.payment_methods enable row level security;

drop policy if exists "public read active payment methods" on public.payment_methods;
drop policy if exists "admins manage payment methods" on public.payment_methods;

create policy "public read active payment methods"
on public.payment_methods
for select
using (is_active = true or public.current_role() is not null);

create policy "admins manage payment methods"
on public.payment_methods
for all
to authenticated
using (public.current_role() = 'ADMINISTRADOR')
with check (public.current_role() = 'ADMINISTRADOR');
