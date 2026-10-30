-- Verifica as regras de segurança do banco. Rodar: npx supabase test db
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@teste.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@teste.local');

select is((select count(*)::int from public.profiles where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')), 2, 'trigger cria perfil para cada usuário');

insert into public.accommodations (id, slug, name, location)
values ('00000000-0000-0000-0000-0000000000c1', 'pousada-teste', 'Pousada Teste',
        extensions.st_point(-46.63, -23.55)::extensions.geography);

insert into public.accommodation_offers (accommodation_id, integration_id, price, price_basis)
values ('00000000-0000-0000-0000-0000000000c1', 'owner', 300, 'diaria');
update public.accommodation_offers set price = 280 where accommodation_id = '00000000-0000-0000-0000-0000000000c1';
select is((select count(*)::int from public.price_history h join public.accommodation_offers o on o.id = h.offer_id where o.accommodation_id = '00000000-0000-0000-0000-0000000000c1'), 2, 'mudança de preço gera histórico');

-- Visitante anônimo
set local role anon;
select is((select count(*)::int from public.accommodations where slug = 'pousada-teste'), 1, 'anônimo lê hospedagens');
select throws_ok($$ insert into public.accommodations (slug, name, location)
  values ('x', 'x', extensions.st_point(0, 0)::extensions.geography) $$, '42501', null,
  'anônimo não grava catálogo');
select throws_ok($$ select config from public.integrations $$, '42501', null,
  'anônimo não lê config das integrações');
select throws_ok($$ select raw from public.source_records $$, '42501', null,
  'anônimo não lê dado bruto das fontes');

-- Usuário A autenticado
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select throws_ok($$ update public.profiles set role = 'admin' $$, '42501', null,
  'usuário não se promove a admin');

select lives_ok($$ insert into public.favorites (user_id, accommodation_id)
  values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1') $$,
  'usuário salva favorito próprio');
select throws_ok($$ insert into public.favorites (user_id, accommodation_id)
  values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'usuário não grava favorito de outro');

select * from finish();
rollback;
