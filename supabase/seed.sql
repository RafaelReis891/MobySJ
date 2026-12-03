insert into public.categories (name, description) values ('Urbana','Modelos ágeis para a rotina'),('Performance','Torque para ir além'),('Scooter','Conforto para a cidade') on conflict (name) do nothing;
insert into public.brands (name, description) values ('Voltzia','Mobilidade elétrica com design e propósito') on conflict (name) do nothing;
insert into public.payment_methods (name) values ('PIX'),('Dinheiro'),('Cartão de crédito'),('Cartão de débito'),('Transferência'),('Financiamento'),('Outros') on conflict (name) do nothing;
insert into public.settings (key,value) values ('store','{"name":"Voltzia","whatsapp":"5511999999999","email":"ola@voltzia.com","city":"São Paulo","state":"SP"}') on conflict (key) do nothing;
