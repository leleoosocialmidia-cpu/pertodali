-- Filtro "acessível a cadeirantes" no Explorar: expõe a etiqueta `wheelchair` do OSM (em `details`).
-- Mesmo corpo de 20261030000006_attractions.sql, com a coluna extra no fim.
drop function public.attractions_nearby;

create function public.attractions_nearby(p_lat double precision, p_lng double precision, p_radius_km double precision, p_max_rows integer default 500)
returns table (
  id uuid, slug text, name text, category_id text, city text, state char(2),
  lat double precision, lng double precision, distance_m double precision,
  rating numeric, verification_status public.verification_status, confidence numeric,
  fee text, has_wiki boolean, photo_url text, discovered_at timestamptz, wheelchair text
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
         a.fee, a.wikidata_id is not null, a.photo_url, a.discovered_at, a.details ->> 'wheelchair'
  from public.attractions a
  where a.merged_into is null
    and extensions.st_dwithin(a.location, center, p_radius_km * 1000)
  order by a.location operator(extensions.<->) center
  limit least(p_max_rows, 1000);
end;
$$;
