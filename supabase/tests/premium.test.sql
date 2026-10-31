-- Premium: o usuário lê a própria validade mas não a altera; usos do assistente são só do servidor.
begin;
select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'premium@teste.local'), ('00000000-0000-0000-0000-000000000099', 'outro-premium@teste.local');
insert into public.assistant_uses (user_id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-000000000099');
update public.profiles set premium_until = now() + interval '30 days' where id = '00000000-0000-0000-0000-0000000000e1';

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select ok((select premium_until > now() from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'), 'usuário lê a própria validade');
select is((select count(*)::int from public.assistant_uses), 1, 'usuário vê só os próprios usos');
select throws_ok($$ insert into public.assistant_uses (user_id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-000000000099');
update public.profiles set premium_until = now() + interval '10 years' where id = '00000000-0000-0000-0000-0000000000e1' $$,
  '42501', null, 'usuário não se dá Premium');
select is((select count(*)::int from public.assistant_uses), 1, 'usuário vê só os próprios usos');
select throws_ok($$ insert into public.assistant_uses (user_id) values ('00000000-0000-0000-0000-0000000000e1') $$, '42501', null, 'cliente não grava usos');
select throws_ok($$ delete from public.assistant_uses $$, '42501', null, 'cliente não apaga usos (renovaria a degustação)');

select * from finish();
rollback;
