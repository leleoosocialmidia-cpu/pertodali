-- Fase 3: busca por raio e caches de geocodificação e rotas.

-- Caches só acessados pelo servidor (secret key); RLS ligado sem políticas = fechado ao público.
create table public.geocode_cache (
  query text primary key,                    -- consulta normalizada
  provider text not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table public.road_distance_cache (
  from_lat numeric(8, 4) not null,           -- 4 casas ≈ 11 m: mesma origem/destino reaproveita
  from_lng numeric(8, 4) not null,
  to_lat numeric(8, 4) not null,
  to_lng numeric(8, 4) not null,
  meters integer not null,
  seconds integer not null,
  provider text not null,
  created_at timestamptz not null default now(),
  primary key (from_lat, from_lng, to_lat, to_lng)
);

alter table public.geocode_cache enable row level security;
alter table public.road_distance_cache enable row level security;
revoke all on public.geocode_cache, public.road_distance_cache from anon, authenticated;

create function public.accommodations_nearby(p_lat double precision, p_lng double precision, p_radius_km double precision, p_max_rows integer default 300)
returns table (
  id uuid, slug text, name text, type_id text, city text, state char(2),
  lat double precision, lng double precision, distance_m double precision,
  rating numeric, verification_status public.verification_status, confidence numeric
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
         extensions.st_distance(a.location, center), a.rating, a.verification_status, a.confidence
  from public.accommodations a
  where a.merged_into is null
    and extensions.st_dwithin(a.location, center, p_radius_km * 1000)
  order by a.location operator(extensions.<->) center
  limit least(p_max_rows, 1000);
end;
$$;

create function public.attractions_nearby(p_lat double precision, p_lng double precision, p_radius_km double precision, p_max_rows integer default 300)
returns table (
  id uuid, slug text, name text, category_id text, city text, state char(2),
  lat double precision, lng double precision, distance_m double precision,
  rating numeric, verification_status public.verification_status, confidence numeric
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
  select a.id, a.slug, a.name, a.category_id, a.city, a.state,
         extensions.st_y(a.location::extensions.geometry), extensions.st_x(a.location::extensions.geometry),
         extensions.st_distance(a.location, center), a.rating, a.verification_status, a.confidence
  from public.attractions a
  where a.merged_into is null
    and extensions.st_dwithin(a.location, center, p_radius_km * 1000)
  order by a.location operator(extensions.<->) center
  limit least(p_max_rows, 1000);
end;
$$;
