-- Fotos licenciadas e informações extras para hospedagens e atrações.

alter table public.accommodations
  add column wikidata_id text check (wikidata_id ~ '^Q[0-9]+$'),
  add column wikipedia_url text,
  add column description_source text,
  add column photo_url text,
  add column photo_page_url text,
  add column photo_author text,                   -- texto puro, nunca HTML
  add column photo_license text,
  add column enriched_at timestamptz,
  add column wiki_checked_at timestamptz,         -- busca por posição + nome já feita
  add column details jsonb not null default '{}';
alter table public.attractions
  add column wiki_checked_at timestamptz,
  add column details jsonb not null default '{}';

create index accommodations_wikidata_idx on public.accommodations (wikidata_id) where wikidata_id is not null;

-- Etiquetas do OSM que viram "Mais informações" (o resto continua só no registro bruto da fonte).
create function public.osm_details(p_tags jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}')
  from jsonb_each_text(coalesce(p_tags, '{}'))
  where key in ('stars', 'rooms', 'beds', 'email', 'contact:email', 'internet_access', 'internet_access:fee', 'wheelchair',
                'smoking', 'dog', 'air_conditioning', 'swimming_pool', 'reservation', 'check_in', 'check_out',
                'ele', 'operator', 'heritage', 'capacity', 'toilets', 'drinking_water', 'shower', 'access', 'description')
    and length(value) <= 300;
$$;

-- Cada registro do OSM gravado ou atualizado atualiza os detalhes (e o vínculo com a Wikidata) do lugar.
create function public.apply_osm_details() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tags jsonb := coalesce(new.raw -> 'tags', new.raw);
  qid text := case when tags ->> 'wikidata' ~ '^Q[0-9]+$' then tags ->> 'wikidata' end;
begin
  if new.accommodation_id is not null then
    update public.accommodations
       set details = public.osm_details(tags), wikidata_id = coalesce(wikidata_id, qid)
     where id = new.accommodation_id;
  elsif new.attraction_id is not null then
    update public.attractions
       set details = public.osm_details(tags), wikidata_id = coalesce(wikidata_id, qid)
     where id = new.attraction_id;
  end if;
  return null;
end;
$$;
create trigger source_records_osm_details after insert or update of raw on public.source_records
for each row when (new.integration_id = 'osm' and new.raw is not null) execute function public.apply_osm_details();
revoke execute on function public.apply_osm_details() from public, anon, authenticated;

-- Preenche os lugares já coletados.
update public.source_records set raw = raw where integration_id = 'osm' and raw is not null;

-- Busca por raio passa a devolver a foto da hospedagem.
drop function public.accommodations_nearby;
create function public.accommodations_nearby(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision,
  p_types text[] default null,
  p_amenities text[] default null,
  p_min_rating numeric default null,
  p_price_basis public.price_basis default 'diaria',
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_max_rows integer default 300
)
returns table (
  id uuid, slug text, name text, type_id text, city text, state char(2),
  lat double precision, lng double precision, distance_m double precision,
  rating numeric, verification_status public.verification_status, confidence numeric,
  min_price numeric, offer_count integer, moderation text, discovered_at timestamptz, photo_url text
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
  select a.id, a.slug, a.name, a.type_id, a.city, a.state,
         extensions.st_y(a.location::extensions.geometry), extensions.st_x(a.location::extensions.geometry),
         extensions.st_distance(a.location, center), a.rating, a.verification_status, a.confidence,
         o.min_price, coalesce(o.offer_count, 0)::integer, a.moderation, a.discovered_at, a.photo_url
  from public.accommodations a
  left join lateral (
    select min(f.price) filter (where f.price_basis = p_price_basis) as min_price, count(*) as offer_count
    from public.accommodation_offers f
    where f.accommodation_id = a.id and f.verification_status <> 'desatualizado'
  ) o on true
  where a.merged_into is null
    and extensions.st_dwithin(a.location, center, p_radius_km * 1000)
    and (p_types is null or a.type_id = any (p_types))
    and (p_min_rating is null or a.rating >= p_min_rating)
    and (p_min_price is null or o.min_price >= p_min_price)
    and (p_max_price is null or o.min_price <= p_max_price)
    and (p_amenities is null or not exists (
      select 1 from unnest(p_amenities) req
      where not exists (select 1 from public.accommodation_amenities aa where aa.accommodation_id = a.id and aa.amenity_id = req)
    ))
  order by a.location operator(extensions.<->) center
  limit least(p_max_rows, 1000);
end;
$$;
