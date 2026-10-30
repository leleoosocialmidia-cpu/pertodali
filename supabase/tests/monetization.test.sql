-- Monetização: patrocínio em vigor, separado e restrito ao raio; cliques e modelos de link fora do alcance do público.
begin;
select plan(9);

delete from public.sponsorships;
insert into public.accommodations (id, slug, name, location, moderation) values
  ('00000000-0000-0000-0000-00000000aa01', 'patro-perto', 'Patrocinada Perto', extensions.st_point(-45.0, -22.0, 4326)::extensions.geography, 'publicado'),
  ('00000000-0000-0000-0000-00000000aa02', 'patro-longe', 'Patrocinada Longe', extensions.st_point(-40.0, -10.0, 4326)::extensions.geography, 'publicado'),
  ('00000000-0000-0000-0000-00000000aa03', 'patro-pend', 'Patrocinada Pendente', extensions.st_point(-45.0, -22.0, 4326)::extensions.geography, 'pendente');
insert into public.sponsorships (accommodation_id, starts_at, ends_at, active, notes) values
  ('00000000-0000-0000-0000-00000000aa01', now() - interval '1 day', now() + interval '1 day', true, 'interno'),
  ('00000000-0000-0000-0000-00000000aa02', now() - interval '1 day', now() + interval '1 day', true, null),
  ('00000000-0000-0000-0000-00000000aa03', now() - interval '1 day', now() + interval '1 day', true, null),
  ('00000000-0000-0000-0000-00000000aa01', now() - interval '3 day', now() - interval '2 day', true, null);

set local role anon;
select is((select count(*)::int from public.sponsored_nearby(-22.0, -45.0, 10)), 1, 'só o patrocínio em vigor, publicado e dentro do raio');
select is((select slug from public.sponsored_nearby(-22.0, -45.0, 10)), 'patro-perto', 'é o mais próximo');
select is((select count(id)::int from public.sponsorships), 3, 'público vê só patrocínios em vigor');
select throws_ok($$ select notes from public.sponsorships $$, '42501', null, 'anotações internas não são públicas');
select throws_ok($$ insert into public.outbound_clicks (kind) values ('oferta') $$, '42501', null, 'público não grava cliques');
select throws_ok($$ select count(*) from public.outbound_clicks $$, '42501', null, 'público não lê cliques');
select throws_ok($$ select link_template from public.integrations $$, '42501', null, 'modelo de link só no servidor');
select throws_ok($$ select * from public.click_report(30) $$, '42501', null, 'relatório de cliques fechado');

reset role;
select throws_ok($$ update public.integrations set link_template = 'http://inseguro' where id = 'booking_link' $$, '23514', null, 'modelo de link exige https');

select * from finish();
rollback;
