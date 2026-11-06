-- Reivindicação: o cliente só lê os próprios pedidos e a decisão é única e atômica.
begin;
select plan(25);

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
select throws_ok($$ update public.accommodations set moderation = 'pendente' where id = '00000000-0000-0000-0000-00000000a001' $$, '42501', null, 'quem ainda não é dono não altera o lugar');
reset role;

select public.review_listing_claim('00000000-0000-0000-0000-00000000c001', true);
select is((select owner_id from public.accommodations where id = '00000000-0000-0000-0000-00000000a001'), '00000000-0000-0000-0000-0000000000c1'::uuid, 'aprovar passa o lugar para o responsável');
select is((select status from public.listing_claims where id = '00000000-0000-0000-0000-00000000c002'), 'rejeitado', 'outros pedidos do lugar são recusados');
select is((select contact_phone from public.listing_claims where id = '00000000-0000-0000-0000-00000000c001'), null, 'telefone apagado depois da decisão');
select is((select count(*)::int from public.source_records where integration_id = 'owner' and accommodation_id = '00000000-0000-0000-0000-00000000a001'), 1, 'lugar ganha a fonte do estabelecimento');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1'), 1, 'responsável é avisado');
select throws_ok($$ select public.review_listing_claim('00000000-0000-0000-0000-00000000c001', false) $$, 'P0001', 'pedido já analisado', 'pedido decidido não muda');

select public.review_listing_claim('00000000-0000-0000-0000-00000000c003', false, 'Não foi possível confirmar');
select is((select owner_id from public.accommodations where id = '00000000-0000-0000-0000-00000000a002'), null, 'recusar não passa o lugar');

-- Dono aprovado (c1, Pousada A) só grava pelo servidor: pela sessão, nada do catálogo.
insert into public.accommodation_offers (id, accommodation_id, integration_id, price, price_basis)
values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'owner', 200, 'diaria');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select throws_ok($$ insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
  values ('00000000-0000-0000-0000-00000000a001', 'owner', 1, 'diaria') $$, '42501', null, 'dono não insere oferta pela sessão');
select throws_ok($$ update public.accommodation_offers set price = 1 where id = '00000000-0000-0000-0000-00000000f001' $$, '42501', null, 'dono não altera oferta pela sessão');
select throws_ok($$ delete from public.accommodation_offers where id = '00000000-0000-0000-0000-00000000f001' $$, '42501', null, 'dono não apaga oferta pela sessão');
select throws_ok($$ insert into public.accommodation_amenities (accommodation_id, amenity_id)
  values ('00000000-0000-0000-0000-00000000a001', (select id from public.amenities limit 1)) $$, '42501', null, 'dono não insere comodidade pela sessão');
select throws_ok($$ insert into public.source_records (integration_id, external_id, accommodation_id, info_type)
  values ('owner', 'x', '00000000-0000-0000-0000-00000000a001', 'hospedagem') $$, '42501', null, 'dono não registra fonte pela sessão');
select throws_ok($$ update public.accommodations set phone = '1' where id = '00000000-0000-0000-0000-00000000a001' $$, '42501', null, 'dono não altera a hospedagem pela sessão');
select throws_ok($$ insert into public.accommodations (slug, name, location, owner_id, moderation)
  values ('nova', 'Nova', 'SRID=4326;POINT(-45 -22)', '00000000-0000-0000-0000-0000000000c1', 'pendente') $$, '42501', null, 'dono não cadastra pela sessão');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select throws_ok($$ insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
  values ('00000000-0000-0000-0000-00000000a001', 'owner', 1, 'diaria') $$, '42501', null, 'quem não é dono não insere oferta');
select throws_ok($$ update public.accommodations set phone = '1' where id = '00000000-0000-0000-0000-00000000a001' $$, '42501', null, 'quem não é dono não altera a hospedagem');
reset role;
select is((select price from public.accommodation_offers where id = '00000000-0000-0000-0000-00000000f001'), 200::numeric, 'oferta continua como estava');

-- Retenção (LGPD): pedido pendente há mais de 60 dias expira e perde os dados de contato.
insert into public.listing_claims (id, accommodation_id, user_id, relation, contact_phone, evidence, created_at) values
  ('00000000-0000-0000-0000-00000000c061', '00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-0000000000c1', 'gerente', '12999990000', 'Pedido antigo sem análise', now() - interval '61 days'),
  ('00000000-0000-0000-0000-00000000c010', '00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-0000000000c2', 'gerente', '12999990001', 'Pedido recente aguardando', now() - interval '10 days');
select public.run_retention();
select results_eq(
  $$ select status, review_note, contact_phone, evidence from public.listing_claims where id = '00000000-0000-0000-0000-00000000c061' $$,
  $$ values ('rejeitado', 'Pedido expirou sem análise', null::text, null::text) $$,
  'pedido de 61 dias expira e perde telefone e comprovação');
select results_eq(
  $$ select status, contact_phone from public.listing_claims where id = '00000000-0000-0000-0000-00000000c010' $$,
  $$ values ('pendente', '12999990001') $$,
  'pedido de 10 dias continua pendente');

select * from finish();
rollback;
