-- Auditoria geral (RLS em todas as tabelas, funções privilegiadas fechadas) e retenção de dados.
begin;
select plan(9);

select is(
  (select coalesce(string_agg(c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  '', 'todas as tabelas públicas têm RLS');

-- Funções security definer executáveis pelo público: só as previstas.
select is(
  (select coalesce(string_agg(p.proname, ', ' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
      and p.proname not in ('is_admin', 'owns_accommodation')
      and p.prorettype <> 'pg_catalog.trigger'::regtype),
  '', 'nenhuma função privilegiada inesperada aberta ao público');

select ok(not has_function_privilege('anon', 'public.run_retention()', 'execute'), 'retenção fechada ao público');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'ret@teste.local');
insert into public.collection_logs (integration_id, status, started_at, area) values
  ('osm', 'ok', now() - interval '100 days', '{"teste": 1}'), ('osm', 'ok', now(), '{"teste": 1}'),
  ('osm', 'running', now() - interval '2 hours', '{"teste": 2}');
insert into public.notifications (user_id, title, body, read_at, created_at) values
  ('00000000-0000-0000-0000-0000000000e1', 'velha lida', 'x', now() - interval '100 days', now() - interval '120 days'),
  ('00000000-0000-0000-0000-0000000000e1', 'velha não lida', 'x', null, now() - interval '120 days'),
  ('00000000-0000-0000-0000-0000000000e1', 'nova', 'x', null, now());
insert into public.outbound_clicks (kind, created_at) values ('oferta', now() - interval '14 months'), ('oferta', now());

select lives_ok($$ select public.run_retention() $$, 'retenção roda');
select is((select count(*)::int from public.collection_logs where started_at < now() - interval '90 days'), 0, 'logs de coleta com mais de 90 dias saem');
select is((select count(*)::int from public.collection_logs where area = '{"teste": 1}'), 1, 'logs recentes ficam');
select is((select error from public.collection_logs where area = '{"teste": 2}'), 'interrompida', 'coleta travada vira erro "interrompida"');
select is((select string_agg(title, ',' order by title) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000e1'),
  'nova,velha não lida', 'avisos lidos há mais de 90 dias saem; não lidos ficam até 1 ano');
select is((select count(*)::int from public.outbound_clicks where created_at < now() - interval '13 months'), 0, 'cliques com mais de 13 meses saem');

select * from finish();
rollback;
