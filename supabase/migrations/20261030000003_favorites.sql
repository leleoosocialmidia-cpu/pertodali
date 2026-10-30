-- Favoritos (MVP). Listas, histórico, alertas e roteiros entram na fase 7.

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  accommodation_id uuid references public.accommodations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(accommodation_id, attraction_id) = 1)
);

create unique index favorites_accommodation_uq on public.favorites (user_id, accommodation_id) where accommodation_id is not null;
create unique index favorites_attraction_uq on public.favorites (user_id, attraction_id) where attraction_id is not null;

alter table public.favorites enable row level security;

create policy "favoritos: só do dono" on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
