-- Fase 7: área do usuário. Tudo privado ao dono, exceto avaliações (públicas).

-- Listas de viagem ------------------------------------------------------------------
create table public.travel_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index travel_lists_user_idx on public.travel_lists (user_id);

create table public.travel_list_items (
  id bigint generated always as identity primary key,
  list_id uuid not null references public.travel_lists (id) on delete cascade,
  accommodation_id uuid references public.accommodations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (num_nonnulls(accommodation_id, attraction_id) = 1)
);
create unique index travel_list_items_acc_uq on public.travel_list_items (list_id, accommodation_id) where accommodation_id is not null;
create unique index travel_list_items_att_uq on public.travel_list_items (list_id, attraction_id) where attraction_id is not null;

-- Histórico de pesquisa (guarda só os parâmetros da busca) ------------------------------
create table public.searches (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) <= 300),
  query text not null check (char_length(query) <= 2000),   -- query string do /explorar
  created_at timestamptz not null default now()
);
create index searches_user_idx on public.searches (user_id, created_at desc);

-- Mantém só as 100 pesquisas mais recentes por usuário.
create function public.prune_searches() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.searches
  where user_id = new.user_id
    and id not in (select id from public.searches where user_id = new.user_id order by created_at desc limit 100);
  return null;
end;
$$;
create trigger searches_prune after insert on public.searches for each row execute function public.prune_searches();

-- Roteiros e comparações salvos ---------------------------------------------------------
create table public.itineraries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  query text not null check (char_length(query) <= 2000),   -- parâmetros do /roteiro (recalcula)
  snapshot jsonb not null,                                  -- paradas no momento em que foi salvo
  created_at timestamptz not null default now()
);
create index itineraries_user_idx on public.itineraries (user_id);

create table public.saved_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  accommodation_ids uuid[] not null check (cardinality(accommodation_ids) between 2 and 4),
  created_at timestamptz not null default now()
);
create index saved_comparisons_user_idx on public.saved_comparisons (user_id);

-- Alertas de preço e notificações no site -------------------------------------------------
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  target_price numeric(12, 2) check (target_price > 0),     -- nulo = avisar qualquer mudança
  active boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, accommodation_id)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- Cada preço novo registrado no histórico dispara os alertas da hospedagem.
create function public.notify_price_alerts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  acc record;
  previous numeric;
begin
  select a.id, a.name, a.slug, o.price_basis, i.name as source
    into acc
    from public.accommodation_offers o
    join public.accommodations a on a.id = o.accommodation_id
    join public.integrations i on i.id = o.integration_id
   where o.id = new.offer_id;

  select h.price into previous from public.price_history h
   where h.offer_id = new.offer_id and h.id < new.id order by h.id desc limit 1;
  if previous is null then
    return null; -- primeiro preço conhecido: não é mudança
  end if;

  insert into public.notifications (user_id, title, body, link)
  select al.user_id,
         'Preço mudou: ' || acc.name,
         format('%s: de R$ %s para R$ %s %s. Fonte: %s, consultado em %s.',
                acc.name, replace(to_char(previous, 'FM999999990.00'), '.', ','), replace(to_char(new.price, 'FM999999990.00'), '.', ','),
                case acc.price_basis when 'diaria' then 'por diária' when 'total' then 'no total' when 'pessoa' then 'por pessoa'
                  when 'mensal' then 'por mês' when 'temporada' then 'por temporada' else '(base não informada)' end,
                acc.source,
                to_char(new.observed_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI')),
         '/hospedagem/' || acc.slug
    from public.alerts al
   where al.accommodation_id = acc.id and al.active
     and (al.target_price is null or new.price <= al.target_price);

  update public.alerts set last_notified_at = now()
   where accommodation_id = acc.id and active and (target_price is null or new.price <= target_price);
  return null;
end;
$$;
create trigger price_history_alerts after insert on public.price_history for each row execute function public.notify_price_alerts();

-- Avaliações dos usuários -------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  accommodation_id uuid references public.accommodations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(accommodation_id, attraction_id) = 1)
);
create unique index reviews_acc_uq on public.reviews (user_id, accommodation_id) where accommodation_id is not null;
create unique index reviews_att_uq on public.reviews (user_id, attraction_id) where attraction_id is not null;
create index reviews_acc_idx on public.reviews (accommodation_id);
create index reviews_att_idx on public.reviews (attraction_id);
create trigger reviews_updated_at before update on public.reviews for each row execute function public.set_updated_at();

-- Nota exibida = média das avaliações dos usuários (nenhuma fonte externa autorizada fornece notas).
create function public.refresh_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record := coalesce(new, old);
begin
  if r.accommodation_id is not null then
    update public.accommodations a set
      rating = (select round(avg(rating)::numeric, 2) from public.reviews where accommodation_id = r.accommodation_id),
      rating_count = (select count(*) from public.reviews where accommodation_id = r.accommodation_id)
    where a.id = r.accommodation_id;
  else
    update public.attractions a set
      rating = (select round(avg(rating)::numeric, 2) from public.reviews where attraction_id = r.attraction_id),
      rating_count = (select count(*) from public.reviews where attraction_id = r.attraction_id)
    where a.id = r.attraction_id;
  end if;
  return null;
end;
$$;
create trigger reviews_rating after insert or update or delete on public.reviews for each row execute function public.refresh_rating();

-- Nome público do autor da avaliação, sem expor o perfil inteiro.
create view public.review_authors with (security_invoker = false) as
  select p.id, coalesce(nullif(split_part(p.display_name, ' ', 1), ''), 'Viajante') as first_name
  from public.profiles p where exists (select 1 from public.reviews r where r.user_id = p.id);
grant select on public.review_authors to anon, authenticated;

-- RLS ------------------------------------------------------------------------------------------
alter table public.travel_lists enable row level security;
alter table public.travel_list_items enable row level security;
alter table public.searches enable row level security;
alter table public.itineraries enable row level security;
alter table public.saved_comparisons enable row level security;
alter table public.alerts enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;

create policy "só do dono" on public.travel_lists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "só do dono" on public.travel_list_items for all to authenticated
  using (exists (select 1 from public.travel_lists l where l.id = list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.travel_lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy "só do dono" on public.searches for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "só do dono" on public.itineraries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "só do dono" on public.saved_comparisons for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "só do dono" on public.alerts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Notificações: o dono lê e marca como lida; só o sistema (gatilho) cria.
create policy "dono lê" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "dono marca lida" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono apaga" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

create policy "leitura pública" on public.reviews for select using (true);
create policy "dono escreve" on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy "dono edita" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono apaga" on public.reviews for delete to authenticated using (user_id = (select auth.uid()));
