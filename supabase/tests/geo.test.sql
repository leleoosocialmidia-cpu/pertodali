-- Busca por raio. Rodar: npx supabase test db
begin;
select plan(8);

-- Isola dos dados de demonstração do seed (tudo é desfeito no rollback).
delete from public.accommodations;
delete from public.attractions;

-- Centro: Praça da Sé, São Paulo (-23.5505, -46.6333)
insert into public.accommodations (slug, name, location) values
  ('perto', 'Perto', extensions.st_point(-46.6333, -23.5595, 4326)::extensions.geography),      -- ~1 km ao sul
  ('longe', 'Longe', extensions.st_point(-46.6333, -23.9100, 4326)::extensions.geography),      -- ~40 km
  ('fora', 'Fora', extensions.st_point(-45.5900, -22.7400, 4326)::extensions.geography);        -- ~140 km
insert into public.accommodations (slug, name, location, merged_into)
select 'duplicada', 'Duplicada', location, id from public.accommodations where slug = 'perto';

insert into public.attractions (slug, name, location, details) values
  ('museu', 'Museu', extensions.st_point(-46.6400, -23.5500, 4326)::extensions.geography, '{"wheelchair":"yes"}');

set local role anon;

select results_eq(
  $$ select slug from public.accommodations_nearby(-23.5505, -46.6333, 50) $$,
  array['perto', 'longe'],
  'raio de 50 km traz as duas próximas, em ordem de distância, sem a fora'
);
select is((select count(*)::int from public.accommodations_nearby(-23.5505, -46.6333, 200)), 3, 'raio de 200 km inclui a de 140 km');
select ok(
  (select distance_m between 900 and 1100 from public.accommodations_nearby(-23.5505, -46.6333, 5) where slug = 'perto'),
  'distância em linha reta em metros (~1 km)'
);
select is((select count(*)::int from public.accommodations_nearby(-23.5505, -46.6333, 5) where slug = 'duplicada'), 0, 'registro mesclado não aparece');
select is((select slug from public.attractions_nearby(-23.5505, -46.6333, 5)), 'museu', 'atrações por raio');
select is((select wheelchair from public.attractions_nearby(-23.5505, -46.6333, 5) where slug = 'museu'), 'yes', 'atração expõe a etiqueta wheelchair do OSM');
select throws_ok($$ select * from public.accommodations_nearby(-23.5, -46.6, 0) $$, '22023', null, 'raio zero é recusado');
select throws_ok($$ select * from public.geocode_cache $$, '42501', null, 'público não lê cache de geocodificação');

select * from finish();
rollback;
