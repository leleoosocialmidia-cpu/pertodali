-- Fotos do estabelecimento: só o servidor grava; visibilidade igual à da hospedagem.
begin;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'dono-foto@teste.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'outro-foto@teste.local');
insert into public.accommodations (id, slug, name, location, owner_id, moderation) values
  ('00000000-0000-0000-0000-00000000fa01', 'foto-pub', 'Foto Publicada', extensions.st_point(-45, -22, 4326)::extensions.geography, '00000000-0000-0000-0000-0000000000f1', 'publicado'),
  ('00000000-0000-0000-0000-00000000fa02', 'foto-pend', 'Foto Pendente', extensions.st_point(-45, -22, 4326)::extensions.geography, '00000000-0000-0000-0000-0000000000f1', 'pendente');
insert into public.accommodation_photos (accommodation_id, storage_path, url, rights_confirmed) values
  ('00000000-0000-0000-0000-00000000fa01', '00000000-0000-0000-0000-00000000fa01/00000000-0000-0000-0000-000000000001.jpg', 'x', true),
  ('00000000-0000-0000-0000-00000000fa02', '00000000-0000-0000-0000-00000000fa02/00000000-0000-0000-0000-000000000002.jpg', 'x', true);

select throws_ok($$ insert into public.accommodation_photos (accommodation_id, storage_path, url, rights_confirmed)
  values ('00000000-0000-0000-0000-00000000fa01', '00000000-0000-0000-0000-00000000fa01/00000000-0000-0000-0000-000000000003.jpg', 'x', false) $$,
  '23514', null, 'exige declaração de direitos');

set local role anon;
select is((select count(*)::int from public.accommodation_photos where url = 'x'), 1, 'visitante vê só fotos de cadastro publicado');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select is((select count(*)::int from public.accommodation_photos where url = 'x'), 2, 'dono vê as fotos do cadastro pendente');
select throws_ok($$ delete from public.accommodation_photos $$, '42501', null, 'dono não apaga direto (só pelo servidor)');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select throws_ok($$ insert into public.accommodation_photos (accommodation_id, storage_path, url, rights_confirmed)
  values ('00000000-0000-0000-0000-00000000fa01', '00000000-0000-0000-0000-00000000fa01/00000000-0000-0000-0000-000000000004.jpg', 'https://mal.example/x.jpg', true) $$,
  '42501', null, 'ninguém grava foto pelo cliente');

select * from finish();
rollback;
