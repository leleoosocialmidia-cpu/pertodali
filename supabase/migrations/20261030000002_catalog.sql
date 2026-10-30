-- Catálogo: fontes, hospedagens, atrações, ofertas e rastreabilidade.
-- Coletores gravam com a service role (ignora RLS); o público só lê.

create table public.integrations (
  id text primary key,                       -- 'osm', 'wikidata', 'owner', 'booking_link'...
  name text not null,
  kind text not null check (kind in ('api', 'affiliate_link', 'owner', 'manual')),
  enabled boolean not null default false,
  requires_credentials boolean not null default false,
  config jsonb not null default '{}',        -- nunca credenciais: essas ficam em variáveis de ambiente
  notes text,
  updated_at timestamptz not null default now()
);

create trigger integrations_updated_at before update on public.integrations
for each row execute function public.set_updated_at();

insert into public.integrations (id, name, kind, enabled, requires_credentials, notes) values
  ('osm', 'OpenStreetMap (Overpass)', 'api', true, false, 'ODbL: exige atribuição © OpenStreetMap contributors'),
  ('wikidata', 'Wikidata', 'api', true, false, 'CC0'),
  ('owner', 'Cadastro do estabelecimento', 'owner', true, false, 'Fonte autorizada de preços'),
  ('manual', 'Inclusão administrativa', 'manual', true, false, null),
  ('booking_link', 'Booking.com (links de afiliado)', 'affiliate_link', false, true, 'Requer ID de afiliado'),
  ('decolar_link', 'Decolar via Awin (links de afiliado)', 'affiliate_link', false, true, 'Requer CNPJ');

create table public.accommodation_types (
  id text primary key,
  label text not null
);

insert into public.accommodation_types (id, label) values
  ('hotel', 'Hotel'), ('pousada', 'Pousada'), ('resort', 'Resort'),
  ('hotel_fazenda', 'Hotel fazenda'), ('casa_temporada', 'Casa de temporada'),
  ('apartamento', 'Apartamento'), ('quarto', 'Quarto individual'), ('chale', 'Chalé'),
  ('cabana', 'Cabana'), ('hostel', 'Hostel'), ('motel', 'Motel'), ('camping', 'Camping'),
  ('trailer_motorhome', 'Trailer e motorhome'), ('locacao_mensal', 'Locação mensal'),
  ('outro', 'Outro');

create table public.amenities (
  id text primary key,
  label text not null
);

insert into public.amenities (id, label) values
  ('piscina', 'Piscina'), ('wifi', 'Wi-Fi'), ('estacionamento', 'Estacionamento'),
  ('cafe_manha', 'Café da manhã'), ('ar_condicionado', 'Ar-condicionado'),
  ('aceita_animais', 'Aceita animais');

create table public.attraction_categories (
  id text primary key,
  label text not null,
  parent_id text references public.attraction_categories (id)
);

-- Lista inicial; categorias novas encontradas nas fontes são inseridas pelos coletores.
insert into public.attraction_categories (id, label) values
  ('natureza', 'Natureza e ecoturismo'), ('cachoeira', 'Cachoeira'), ('praia', 'Praia'),
  ('rio_lago', 'Rio e lago'), ('parque_natural', 'Parque natural'), ('trilha', 'Trilha'),
  ('mirante', 'Mirante'), ('rural', 'Turismo rural'), ('gastronomia', 'Gastronomia'),
  ('religioso', 'Turismo religioso'), ('historico', 'Turismo histórico'), ('museu', 'Museu'),
  ('monumento', 'Monumento'), ('cultural', 'Ponto cultural'), ('diversao', 'Parque de diversão'),
  ('aventura', 'Aventura'), ('restaurante', 'Restaurante'), ('bar_cafe', 'Bar e cafeteria'),
  ('passeio', 'Passeio guiado'), ('evento', 'Evento e festival'), ('outro', 'Outro');

update public.attraction_categories set parent_id = 'natureza'
where id in ('cachoeira', 'praia', 'rio_lago', 'parque_natural', 'trilha', 'mirante');
update public.attraction_categories set parent_id = 'gastronomia'
where id in ('restaurante', 'bar_cafe');

create table public.accommodations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  type_id text not null default 'outro' references public.accommodation_types (id),
  description text,
  address text,
  city text,
  state char(2),
  location extensions.geography(point, 4326) not null,
  phone text,
  website text,
  social jsonb not null default '{}',
  rating numeric(3, 2) check (rating between 0 and 5),
  rating_count integer check (rating_count >= 0),
  max_guests integer check (max_guests > 0),
  bedrooms integer check (bedrooms >= 0),
  beds integer check (beds >= 0),
  owner_id uuid references public.profiles (id) on delete set null,
  merged_into uuid references public.accommodations (id),  -- deduplicação reversível
  confidence numeric(3, 2) not null default 0.5 check (confidence between 0 and 1),
  verification_status public.verification_status not null default 'nao_verificado',
  discovered_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (merged_into is distinct from id)
);

create index accommodations_location_idx on public.accommodations using gist (location);
create index accommodations_name_trgm_idx on public.accommodations using gin (name extensions.gin_trgm_ops);
create index accommodations_type_idx on public.accommodations (type_id);
create trigger accommodations_updated_at before update on public.accommodations
for each row execute function public.set_updated_at();

create table public.accommodation_amenities (
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  amenity_id text not null references public.amenities (id),
  verification_status public.verification_status not null default 'nao_verificado',
  primary key (accommodation_id, amenity_id)
);

create index accommodation_amenities_amenity_idx on public.accommodation_amenities (amenity_id);

create table public.attractions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id text not null default 'outro' references public.attraction_categories (id),
  description text,
  address text,
  city text,
  state char(2),
  location extensions.geography(point, 4326) not null,
  phone text,
  website text,
  social jsonb not null default '{}',
  opening_hours text,                        -- formato opening_hours do OSM
  entry_price numeric(12, 2) check (entry_price >= 0),
  entry_price_currency char(3) not null default 'BRL',
  rating numeric(3, 2) check (rating between 0 and 5),
  rating_count integer check (rating_count >= 0),
  merged_into uuid references public.attractions (id),
  confidence numeric(3, 2) not null default 0.5 check (confidence between 0 and 1),
  verification_status public.verification_status not null default 'nao_verificado',
  discovered_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (merged_into is distinct from id)
);

create index attractions_location_idx on public.attractions using gist (location);
create index attractions_name_trgm_idx on public.attractions using gin (name extensions.gin_trgm_ops);
create index attractions_category_idx on public.attractions (category_id);
create trigger attractions_updated_at before update on public.attractions
for each row execute function public.set_updated_at();

-- Registro de cada fonte para cada entidade: origem, URL, datas e dado bruto.
create table public.source_records (
  id uuid primary key default gen_random_uuid(),
  integration_id text not null references public.integrations (id),
  external_id text not null,
  accommodation_id uuid references public.accommodations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  source_url text,
  info_type text,
  raw jsonb,
  verification_status public.verification_status not null default 'nao_verificado',
  discovered_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  unique (integration_id, external_id),
  check (num_nonnulls(accommodation_id, attraction_id) <= 1)
);

create index source_records_accommodation_idx on public.source_records (accommodation_id);
create index source_records_attraction_idx on public.source_records (attraction_id);

create type public.price_basis as enum ('diaria', 'total', 'pessoa', 'mensal', 'temporada');

create table public.accommodation_offers (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  integration_id text not null references public.integrations (id),
  url text,
  price numeric(12, 2) check (price >= 0),   -- nulo = só link, sem preço conhecido
  currency char(3) not null default 'BRL',
  price_basis public.price_basis,
  check_in date,
  check_out date,
  guests integer check (guests > 0),
  taxes_included boolean,
  fees numeric(12, 2) check (fees >= 0),
  conditions text,
  verification_status public.verification_status not null default 'nao_verificado',
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (check_out is null or check_in is null or check_out > check_in),
  check (price is null or price_basis is not null)
);

create index accommodation_offers_accommodation_idx on public.accommodation_offers (accommodation_id);

create table public.price_history (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.accommodation_offers (id) on delete cascade,
  price numeric(12, 2) not null,
  currency char(3) not null,
  observed_at timestamptz not null default now()
);

create index price_history_offer_idx on public.price_history (offer_id, observed_at desc);

create function public.record_price_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.price is not null and (tg_op = 'INSERT' or new.price is distinct from old.price) then
    insert into public.price_history (offer_id, price, currency) values (new.id, new.price, new.currency);
  end if;
  return new;
end;
$$;

create trigger accommodation_offers_price_history after insert or update of price on public.accommodation_offers
for each row execute function public.record_price_change();

create table public.collection_logs (
  id bigint generated always as identity primary key,
  integration_id text not null references public.integrations (id),
  status text not null check (status in ('running', 'ok', 'partial', 'error')),
  area jsonb,
  records integer not null default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index collection_logs_started_idx on public.collection_logs (started_at desc);

create table public.duplicate_candidates (
  id bigint generated always as identity primary key,
  a_id uuid not null references public.accommodations (id) on delete cascade,
  b_id uuid not null references public.accommodations (id) on delete cascade,
  score numeric(3, 2) not null check (score between 0 and 1),
  reasons jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'merged', 'rejected')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  unique (a_id, b_id),
  check (a_id < b_id)
);

-- RLS -------------------------------------------------------------------------

alter table public.integrations enable row level security;
alter table public.accommodation_types enable row level security;
alter table public.amenities enable row level security;
alter table public.attraction_categories enable row level security;
alter table public.accommodations enable row level security;
alter table public.accommodation_amenities enable row level security;
alter table public.attractions enable row level security;
alter table public.source_records enable row level security;
alter table public.accommodation_offers enable row level security;
alter table public.price_history enable row level security;
alter table public.collection_logs enable row level security;
alter table public.duplicate_candidates enable row level security;

create policy "leitura pública" on public.integrations for select using (true);
create policy "leitura pública" on public.accommodation_types for select using (true);
create policy "leitura pública" on public.amenities for select using (true);
create policy "leitura pública" on public.attraction_categories for select using (true);
create policy "leitura pública" on public.accommodations for select using (true);
create policy "leitura pública" on public.accommodation_amenities for select using (true);
create policy "leitura pública" on public.attractions for select using (true);
create policy "leitura pública" on public.source_records for select using (true);
create policy "leitura pública" on public.accommodation_offers for select using (true);
create policy "leitura pública" on public.price_history for select using (true);

create policy "admin gerencia" on public.integrations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin lê" on public.collection_logs for select to authenticated
  using ((select public.is_admin()));
create policy "admin gerencia" on public.duplicate_candidates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Colunas internas fora do alcance do público.
revoke select on public.integrations from anon, authenticated;
grant select (id, name, kind, enabled, requires_credentials) on public.integrations to anon, authenticated;
revoke select on public.source_records from anon, authenticated;
grant select (id, integration_id, external_id, accommodation_id, attraction_id, source_url, info_type,
  verification_status, discovered_at, last_checked_at) on public.source_records to anon, authenticated;
