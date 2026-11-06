-- Cadastro pelo proprietário, moderação, fila de coleta e busca com filtros. Rodar: npx supabase test db
begin;
select plan(14);

delete from public.accommodations;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'dono@teste.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'outro@teste.local');

insert into public.accommodations (id, slug, name, type_id, location, rating) values
  ('00000000-0000-0000-0000-00000000aa01', 'osm-pousada', 'Pousada Pública', 'pousada', extensions.st_point(-46.63, -23.55, 4326)::extensions.geography, 4.6),
  ('00000000-0000-0000-0000-00000000aa02', 'osm-hotel', 'Hotel Público', 'hotel', extensions.st_point(-46.64, -23.55, 4326)::extensions.geography, 3.9);
insert into public.accommodation_amenities values ('00000000-0000-0000-0000-00000000aa01', 'piscina', 'nao_verificado');
insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
values ('00000000-0000-0000-0000-00000000aa01', 'manual', 250, 'diaria');

-- Filtros da busca (como visitante)
set local role anon;
select is((select count(*)::int from public.accommodations_nearby(-23.55, -46.63, 5, p_types => array['pousada'])), 1, 'filtro por tipo');
select is((select count(*)::int from public.accommodations_nearby(-23.55, -46.63, 5, p_amenities => array['piscina'])), 1, 'filtro por comodidade');
select is((select count(*)::int from public.accommodations_nearby(-23.55, -46.63, 5, p_min_rating => 4)), 1, 'filtro por avaliação');
select is((select count(*)::int from public.accommodations_nearby(-23.55, -46.63, 5, p_max_price => 200)), 0, 'filtro por preço máximo');
select is((select min_price from public.accommodations_nearby(-23.55, -46.63, 5) where slug = 'osm-pousada'), 250::numeric, 'menor diária calculada');
select throws_ok($$ select public.claim_collection_cells(array['x'], 'accommodation', '1 day', 1) $$, '42501', null, 'público não reserva coleta');

-- Cadastro do proprietário: o servidor grava com a secret key (createListing); a sessão não grava.
reset role;
insert into public.accommodations (slug, name, location, owner_id, moderation)
values ('minha', 'Minha Pousada', extensions.st_point(-46.63, -23.56, 4326)::extensions.geography,
        '00000000-0000-0000-0000-0000000000a1', 'pendente');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';

select throws_ok($$ insert into public.accommodations (slug, name, location, owner_id, moderation)
  values ('pela-sessao', 'X', extensions.st_point(-46.63, -23.56, 4326)::extensions.geography,
          '00000000-0000-0000-0000-0000000000a1', 'pendente') $$, '42501', null, 'cadastro só pelo servidor, nem como pendente');
select throws_ok($$ insert into public.accommodations (slug, name, location, owner_id, moderation)
  values ('auto-publicada', 'X', extensions.st_point(0, 0, 4326)::extensions.geography, '00000000-0000-0000-0000-0000000000a1', 'publicado') $$,
  '42501', null, 'dono não publica sozinho');
select throws_ok($$ update public.accommodations set verification_status = 'confirmado_fonte' where slug = 'minha' $$,
  '42501', null, 'dono não altera o status de verificação');
select throws_ok($$ insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
  select id, 'owner', 300, 'diaria' from public.accommodations where slug = 'minha' $$, '42501', null, 'preço da própria hospedagem só pelo servidor');
select throws_ok($$ insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
  values ('00000000-0000-0000-0000-00000000aa01', 'owner', 1, 'diaria') $$, '42501', null, 'dono não informa preço de outra hospedagem');
select is((select count(*)::int from public.accommodations where slug = 'minha'), 1, 'dono vê o próprio cadastro pendente');

-- Outro usuário e visitante não veem o pendente
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select is((select count(*)::int from public.accommodations where slug = 'minha'), 0, 'outro usuário não vê pendente');
reset role;
set local role anon;
select is((select count(*)::int from public.accommodations_nearby(-23.55, -46.63, 5) where slug = 'minha'), 0, 'pendente fora da busca pública');

select * from finish();
rollback;
