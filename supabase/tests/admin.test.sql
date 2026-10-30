-- Painel administrativo: funções fechadas ao público, auditoria e agrupamento de duplicidades. Rodar: npx supabase test db
begin;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'adm@teste.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'usr@teste.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d1';
insert into public.accommodations (id, slug, name, location) values
  ('00000000-0000-0000-0000-00000000dd01', 'pousada-sol-a', 'Pousada Sol', extensions.st_point(-45.5, -22.7, 4326)::extensions.geography),
  ('00000000-0000-0000-0000-00000000dd02', 'pousada-sol-b', 'Pousada do Sol', extensions.st_point(-45.5, -22.7, 4326)::extensions.geography);
insert into public.duplicate_candidates (id, a_id, b_id, score) overriding system value
values (900001, '00000000-0000-0000-0000-00000000dd01', '00000000-0000-0000-0000-00000000dd02', 0.75);
insert into public.admin_audit (admin_id, action) values ('00000000-0000-0000-0000-0000000000d1', 'teste');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d2", "role": "authenticated"}';
select throws_ok($$ select public.admin_overview() $$, '42501', null, 'usuário comum não lê o painel');
select throws_ok($$ select public.merge_duplicate(900001, '00000000-0000-0000-0000-00000000dd01', null) $$, '42501', null, 'usuário comum não agrupa');
select is((select count(*)::int from public.admin_audit), 0, 'usuário comum não vê a auditoria');
select throws_ok($$ insert into public.admin_audit (action) values ('x') $$, '42501', null, 'ninguém grava auditoria pelo cliente');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select is((select count(*)::int from public.admin_audit where action = 'teste'), 1, 'admin lê a auditoria');

-- Como a service role (o servidor do painel)
reset role;
select ok((public.admin_overview() ->> 'pending_duplicates')::int >= 1, 'painel conta duplicidades pendentes');
select throws_ok($$ select public.merge_duplicate(900001, '00000000-0000-0000-0000-0000000000d1', null) $$, 'P0001', null, 'só mantém um dos dois do par');
select lives_ok($$ select public.merge_duplicate(900001, '00000000-0000-0000-0000-00000000dd01', '00000000-0000-0000-0000-0000000000d1') $$, 'agrupa');
select is((select merged_into from public.accommodations where id = '00000000-0000-0000-0000-00000000dd02'), '00000000-0000-0000-0000-00000000dd01'::uuid, 'o outro aponta para o mantido');
select lives_ok($$ select public.unmerge_duplicate(900001, null) $$, 'desfaz');
select is((select (merged_into is null and c.status = 'pending') from public.accommodations, public.duplicate_candidates c
           where accommodations.id = '00000000-0000-0000-0000-00000000dd02' and c.id = 900001), true, 'volta para a fila, sem agrupamento');

select * from finish();
rollback;
