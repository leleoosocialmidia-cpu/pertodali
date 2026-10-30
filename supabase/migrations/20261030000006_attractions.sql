-- Fase 5: atrações — campos de enriquecimento, novas categorias e busca.

alter table public.attractions
  add column fee text check (fee in ('gratuito', 'pago')),
  add column fee_text text,                       -- valor bruto da fonte (ex.: tag charge do OSM)
  add column wikidata_id text check (wikidata_id ~ '^Q[0-9]+$'),
  add column wikipedia_url text,
  add column description_source text,             -- 'wikipedia', 'wikidata', 'osm'
  add column photo_url text,
  add column photo_page_url text,
  add column photo_author text,                   -- texto puro, nunca HTML
  add column photo_license text,
  add column enriched_at timestamptz;

create index attractions_wikidata_idx on public.attractions (wikidata_id) where wikidata_id is not null;

insert into public.attraction_categories (id, label, parent_id) values
  ('parque', 'Parque urbano', null),
  ('pico', 'Pico e montanha', 'natureza'),
  ('caverna', 'Gruta e caverna', 'natureza'),
  ('zoologico', 'Zoológico e aquário', null),
  ('arte', 'Arte e galeria', 'cultural');

drop function public.attractions_nearby;

create function public.attractions_nearby(p_lat double precision, p_lng double precision, p_radius_km double precision, p_max_rows integer default 500)
returns table (
  id uuid, slug text, name text, category_id text, city text, state char(2),
  lat double precision, lng double precision, distance_m double precision,
  rating numeric, verification_status public.verification_status, confidence numeric,
  fee text, has_wiki boolean, photo_url text, discovered_at timestamptz
)
language plpgsql stable set search_path = '' as $$
declare
  center extensions.geography;
begin
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'coordenadas inválidas' using errcode = '22023';
  end if;
  if p_radius_km <= 0 or p_radius_km > 500 then
    raise exception 'raio deve estar entre 0 e 500 km' using errcode = '22023';
  end if;
  center := extensions.st_point(p_lng, p_lat, 4326)::extensions.geography;

  return query
  select a.id, a.slug, a.name, a.category_id, a.city, a.state, a.lat, a.lng,
         extensions.st_distance(a.location, center), a.rating, a.verification_status, a.confidence,
         a.fee, a.wikidata_id is not null, a.photo_url, a.discovered_at
  from public.attractions a
  where a.merged_into is null
    and extensions.st_dwithin(a.location, center, p_radius_km * 1000)
  order by a.location operator(extensions.<->) center
  limit least(p_max_rows, 1000);
end;
$$;

insert into public.integrations (id, name, kind, enabled, requires_credentials, notes) values
  ('wikipedia', 'Wikipédia', 'api', true, false, 'Textos CC BY-SA 4.0: exigem atribuição e link'),
  ('wikimedia_commons', 'Wikimedia Commons', 'api', true, false, 'Só fotos com licença livre; exibir autor e licença');
