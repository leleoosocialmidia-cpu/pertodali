-- Fase 9: monetização. Patrocínios ficam separados dos resultados orgânicos; cliques são contados sem dados pessoais.

-- Modelo de link de afiliado, preenchido pelo admin com o formato que o programa de afiliados fornecer.
-- Placeholders: {busca} (nome + cidade), {nome}, {cidade}. Só o servidor lê.
alter table public.integrations add column link_template text check (link_template ~ '^https://');

-- Destaques patrocinados ----------------------------------------------------------------
create table public.sponsorships (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid references public.accommodations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  active boolean not null default true,
  amount numeric(12, 2) not null default 0 check (amount >= 0),  -- 0 durante a fase de testes
  notes text check (char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(accommodation_id, attraction_id) = 1),
  check (ends_at > starts_at)
);
alter table public.sponsorships enable row level security;
-- O público só enxerga o patrocínio em vigor e só as colunas necessárias para exibi-lo.
create policy "em vigor" on public.sponsorships for select
  using (active and now() between starts_at and ends_at);
revoke all on public.sponsorships from anon, authenticated;
grant select (id, accommodation_id, attraction_id, starts_at, ends_at, active) on public.sponsorships to anon, authenticated;

-- Patrocinados em vigor dentro do raio, mais próximos primeiro.
create function public.sponsored_nearby(p_lat double precision, p_lng double precision, p_radius_km double precision, p_limit integer default 2)
returns table (sponsorship_id uuid, kind text, slug text, name text, city text, distance_m double precision)
language sql stable set search_path = '' as $$
  with here as (select extensions.st_point(p_lng, p_lat, 4326)::extensions.geography as g)
  select * from (
    select s.id, 'hospedagem', a.slug, a.name, a.city, extensions.st_distance(a.location, here.g)
    from public.sponsorships s join public.accommodations a on a.id = s.accommodation_id, here
    where s.active and now() between s.starts_at and s.ends_at
      and a.merged_into is null and a.moderation = 'publicado'
      and extensions.st_dwithin(a.location, here.g, p_radius_km * 1000)
    union all
    select s.id, 'atracao', t.slug, t.name, t.city, extensions.st_distance(t.location, here.g)
    from public.sponsorships s join public.attractions t on t.id = s.attraction_id, here
    where s.active and now() between s.starts_at and s.ends_at
      and t.merged_into is null
      and extensions.st_dwithin(t.location, here.g, p_radius_km * 1000)
  ) x
  order by 6
  limit least(p_limit, 5);
$$;

-- Cliques de saída: só o tipo, o alvo e a hora. Sem usuário, IP ou navegador.
create table public.outbound_clicks (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('oferta', 'afiliado', 'patrocinado')),
  integration_id text references public.integrations (id) on delete set null,
  accommodation_id uuid references public.accommodations (id) on delete set null,
  attraction_id uuid references public.attractions (id) on delete set null,
  sponsorship_id uuid references public.sponsorships (id) on delete set null,
  created_at timestamptz not null default now()
);
create index outbound_clicks_created_idx on public.outbound_clicks (created_at desc);
alter table public.outbound_clicks enable row level security;
revoke all on public.outbound_clicks from anon, authenticated;

create function public.click_report(p_days integer)
returns table (kind text, integration_id text, total bigint)
language sql stable set search_path = '' as $$
  select c.kind, c.integration_id, count(*)
  from public.outbound_clicks c
  where c.created_at > now() - make_interval(days => p_days)
  group by 1, 2
  order by 3 desc;
$$;
revoke execute on function public.click_report from public, anon, authenticated;
