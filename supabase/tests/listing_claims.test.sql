-- Reivindicação: o cliente só lê os próprios pedidos e a decisão é única e atômica.
begin;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'dono@teste.local'), ('00000000-0000-0000-0000-0000000000c2', 'outro@teste.local');
insert into public.accommodations (id, slug, name, type_id, location) values
  ('00000000-0000-0000-0000-00000000a001', 'pousada-a', 'Pousada A', (select id from public.accommodation_types limit 1), 'SRID=4326;POINT(-45 -22)'),
  ('00000000-0000-0000-0000-00000000a002', 'pousada-b', 'Pousada B', (select id from public.accommodation_types limit 1), 'SRID=4326;POINT(-45 -22)');
insert into public.listing_claims (id, accommodation_id, user_id, relation, contact_phone, evidence) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000c1', 'proprietario', '12999990000', 'Meu nome está no site oficial'),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000c2', 'gerente', '12999990001', 'Sou gerente desde o ano passado'),
  ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-0000000000c2', 'gerente', '12999990001', 'Sou gerente desde o ano passado');

select throws_ok($$ insert into public.listing_claims (accommodation_id, user_id, relation, contact_phone, evidence) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000c1', 'gerente', '12999990000', 'Segundo pedido igual') $$,
  '23505', null, 'só um pedido pendente por usuário e lugar');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select is((select count(*)::int from public.listing_claims), 1, 'usuário vê só os próprios pedidos');
select throws_ok($$ insert into public.listing_claims (accommodation_id, user_id, relation, contact_phone, evidence) values
  ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-0000000000c1', 'gerente', '12999990000', 'Pedido direto pelo cliente') $$, '42501', null, 'cliente não cria pedido sem passar pelo servidor');
select throws_ok($$ update public.listing_claims set status = 'aprovado' $$, '42501', null, 'cliente não se aprova');
select throws_ok($$ select public.review_listing_claim('00000000-0000-0000-0000-00000000c001', true) $$, '42501', null, 'cliente não chama a decisão');
update public.accommodations set moderation = 'pendente' where id = '00000000-0000-0000-0000-00000000a001';
reset role;
select is((select moderation::text from public.accommodations where id = '00000000-0000-0000-0000-00000000a001'), 'publicado', 'quem ainda não é dono não altera o lugar');

select public.review_listing_claim('00000000-0000-0000-0000-00000000c001', true);
select is((select owner_id from public.accommodations where id = '00000000-0000-0000-0000-00000000a001'), '00000000-0000-0000-0000-0000000000c1'::uuid, 'aprovar passa o lugar para o responsável');
select is((select status from public.listing_claims where id = '00000000-0000-0000-0000-00000000c002'), 'rejeitado', 'outros pedidos do lugar são recusados');
select is((select contact_phone from public.listing_claims where id = '00000000-0000-0000-0000-00000000c001'), null, 'telefone apagado depois da decisão');
select is((select count(*)::int from public.source_records where integration_id = 'owner' and accommodation_id = '00000000-0000-0000-0000-00000000a001'), 1, 'lugar ganha a fonte do estabelecimento');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1'), 1, 'responsável é avisado');
select throws_ok($$ select public.review_listing_claim('00000000-0000-0000-0000-00000000c001', false) $$, 'P0001', 'pedido já analisado', 'pedido decidido não muda');

select public.review_listing_claim('00000000-0000-0000-0000-00000000c003', false, 'Não foi possível confirmar');
select is((select owner_id from public.accommodations where id = '00000000-0000-0000-0000-00000000a002'), null, 'recusar não passa o lugar');

select * from finish();
rollback;
