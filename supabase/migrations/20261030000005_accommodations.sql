-- Fase 4: moderação, cadastro pelo proprietário, fila de coleta, deduplicação e busca com filtros.

create extension if not exists unaccent with schema extensions;

-- Coordenadas legíveis pela API (geography chega como binário no PostgREST).
alter table public.accommodations
  add column lat double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  add column lng double precision generated always as (extensions.st_x(location::extensions.geometry)) stored;
alter table public.attractions
  add column lat double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  add column lng double precision generated always as (extensions.st_x(location::extensions.geometry)) stored;

-- Moderação ---------------------------------------------------------------------
-- Cadastros de proprietários nascem 'pendente' e só aparecem ao público depois de aprovados.
alter table public.accommodations
  add column moderation text not null default 'publicado' check (moderation in ('pendente', 'publicado', 'rejeitado'));

drop policy "leitura pública" on public.accommodations;
create policy "leitura pública" on public.accommodations for select
  using (moderation = 'publicado' or owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "dono cadastra" on public.accommodations for insert to authenticated
  with check (owner_id = (select auth.uid()) and moderation = 'pendente');
create policy "dono edita" on public.accommodations for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and moderation = 'pendente');

-- O dono só mexe nos dados descritivos; confiança, verificação e mesclagem são do sistema.
revoke insert, update on public.accommodations from authenticated, anon;
grant insert (slug, name, type_id, description, address, city, state, location, phone, website, social,
  max_guests, bedrooms, beds, owner_id, moderation) on public.accommodations to authenticated;
grant update (name, type_id, description, address, city, state, location, phone, website, social,
  max_guests, bedrooms, beds, moderation) on public.accommodations to authenticated;

-- Comodidades e ofertas: o dono gerencia as da própria hospedagem, só pela fonte 'owner'.
create function public.owns_accommodation(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.accommodations where id = p_id and owner_id = (select auth.uid()));
$$;

create policy "dono gerencia" on public.accommodation_amenities for all to authenticated
  using ((select public.owns_accommodation(accommodation_id)))
  with check ((select public.owns_accommodation(accommodation_id)));
revoke insert, update on public.accommodation_amenities from authenticated, anon;
grant insert (accommodation_id, amenity_id) on public.accommodation_amenities to authenticated;

-- O histórico de preço é gravado pelo sistema mesmo quando quem altera a oferta é o dono.
alter function public.record_price_change() security definer;

create policy "dono gerencia" on public.accommodation_offers for all to authenticated
  using (integration_id = 'owner' and (select public.owns_accommodation(accommodation_id)))
  with check (integration_id = 'owner' and (select public.owns_accommodation(accommodation_id)));
revoke insert, update on public.accommodation_offers from authenticated, anon;
grant insert (accommodation_id, integration_id, url, price, currency, price_basis, check_in, check_out, guests,
  taxes_included, fees, conditions) on public.accommodation_offers to authenticated;
grant update (url, price, currency, price_basis, check_in, check_out, guests, taxes_included, fees, conditions,
  last_checked_at) on public.accommodation_offers to authenticated;

create policy "dono registra fonte" on public.source_records for insert to authenticated
  with check (integration_id = 'owner' and (select public.owns_accommodation(accommodation_id)));
grant insert (integration_id, external_id, accommodation_id, source_url, info_type) on public.source_records to authenticated;

-- Fila de coleta por células de 0,25° (~28 km) ------------------------------------
create table public.collection_cells (
  cell text not null,                          -- canto sudoeste, ex.: '-23.75_-46.75'
  kind text not null check (kind in ('accommodation', 'attraction')),
  status text not null default 'pendente' check (status in ('pendente', 'coletando', 'ok', 'erro')),
  attempts integer not null default 0,
  last_error text,
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  collected_at timestamptz,
  primary key (cell, kind)
);

alter table public.collection_cells enable row level security;
revoke all on public.collection_cells from anon, authenticated;

-- Reserva células de forma atômica, para duas requisições não coletarem a mesma área.
create function public.claim_collection_cells(p_cells text[], p_kind text, p_stale_after interval, p_limit integer)
returns setof text
language sql volatile set search_path = '' as $$
  insert into public.collection_cells as c (cell, kind, status, started_at, attempts)
  select u.x, p_kind, 'coletando', now(), 1
  from unnest(p_cells) with ordinality as u (x, ord)
  where not exists (
    select 1 from public.collection_cells e
    where e.cell = u.x and e.kind = p_kind
      and not ((e.status = 'ok' and e.collected_at < now() - p_stale_after)
            or (e.status in ('pendente', 'erro') and e.attempts < 5)
            or (e.status = 'coletando' and e.started_at < now() - interval '10 minutes'))  -- travada
  )
  order by u.ord
  limit p_limit
  on conflict (cell, kind) do update
    set status = 'coletando', started_at = now(), attempts = c.attempts + 1
  returning cell;
$$;
revoke execute on function public.claim_collection_cells from public, anon, authenticated;

-- Candidatos a duplicidade ---------------------------------------------------------
create function public.accommodation_match_candidates(p_lat double precision, p_lng double precision, p_name text, p_radius_m double precision default 300)
returns table (id uuid, name text, phone text, website text, type_id text, distance_m double precision, name_similarity real)
language sql stable set search_path = '' as $$
  select a.id, a.name, a.phone, a.website, a.type_id,
         extensions.st_distance(a.location, extensions.st_point(p_lng, p_lat, 4326)::extensions.geography),
         extensions.similarity(extensions.unaccent(lower(a.name)), extensions.unaccent(lower(p_name)))
  from public.accommodations a
  where a.merged_into is null
    and extensions.st_dwithin(a.location, extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_radius_m)
  order by 7 desc
  limit 5;
$$;
revoke execute on function public.accommodation_match_candidates from public, anon, authenticated;

-- Busca por raio com filtros ---------------------------------------------------------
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
  min_price numeric, offer_count integer, moderation text, discovered_at timestamptz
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
         o.min_price, coalesce(o.offer_count, 0)::integer, a.moderation, a.discovered_at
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
