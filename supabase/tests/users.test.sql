-- Área do usuário: privacidade, alertas de preço e avaliações. Rodar: npx supabase test db
begin;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@teste.local', '{"display_name": "Carla Souza"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@teste.local', '{}');
insert into public.accommodations (id, slug, name, location) values
  ('00000000-0000-0000-0000-00000000ee01', 'pousada-alerta', 'Pousada Alerta', extensions.st_point(-46.6, -23.5, 4326)::extensions.geography);
insert into public.accommodation_offers (id, accommodation_id, integration_id, price, price_basis)
values ('00000000-0000-0000-0000-00000000ff01', '00000000-0000-0000-0000-00000000ee01', 'manual', 400, 'diaria');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}';

select lives_ok($$ insert into public.travel_lists (name) values ('Férias') $$, 'cria lista (user_id automático)');
select lives_ok($$ insert into public.alerts (accommodation_id, target_price) values ('00000000-0000-0000-0000-00000000ee01', 350) $$, 'cria alerta com preço-alvo');
select lives_ok($$ insert into public.reviews (accommodation_id, rating, comment) values ('00000000-0000-0000-0000-00000000ee01', 5, 'Ótima') $$, 'avalia');
select throws_ok($$ insert into public.reviews (accommodation_id, rating) values ('00000000-0000-0000-0000-00000000ee01', 4) $$, '23505', null, 'uma avaliação por pessoa e lugar');
select throws_ok($$ insert into public.notifications (user_id, title, body) values ('00000000-0000-0000-0000-0000000000c1', 'x', 'y') $$, '42501', null, 'usuário não cria notificação');
select throws_ok($$ insert into public.searches (user_id, label, query) values ('00000000-0000-0000-0000-0000000000c2', 'x', 'y') $$, '42501', null, 'não grava histórico em nome de outro');

-- Outro usuário não vê nada do primeiro, mas vê a avaliação pública
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select is((select count(*)::int from public.travel_lists), 0, 'listas são privadas');
select is((select count(*)::int from public.alerts), 0, 'alertas são privados');
select is((select count(*)::int from public.reviews), 1, 'avaliações são públicas');
select is((select first_name from public.review_authors where id = '00000000-0000-0000-0000-0000000000c1'), 'Carla', 'só o primeiro nome do autor é público');

-- Gatilhos (como o sistema)
reset role;
select is((select rating from public.accommodations where slug = 'pousada-alerta'), 5.00, 'nota média atualizada pela avaliação');

update public.accommodation_offers set price = 380 where id = '00000000-0000-0000-0000-00000000ff01';
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1'), 0, 'acima do preço-alvo: sem aviso');
update public.accommodation_offers set price = 320 where id = '00000000-0000-0000-0000-00000000ff01';
select ok((select body like '%de R$ 380,00 para R$ 320,00 por diária%' from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1'), 'abaixo do alvo: notificação com preços, fonte e data');

select * from finish();
rollback;
