-- Fase 8: painel administrativo. O painel confere o papel 'admin' no servidor e grava com a service role;
-- as funções abaixo não ficam expostas a anon/authenticated.

-- Registro de toda ação administrativa (quem, o quê, quando).
create table public.admin_audit (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index admin_audit_created_idx on public.admin_audit (created_at desc);
alter table public.admin_audit enable row level security;
create policy "admin lê" on public.admin_audit for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete on public.admin_audit from anon, authenticated;

-- Agrupa uma duplicidade: 'p_drop' passa a apontar para 'p_keep' e some das buscas (reversível).
create function public.merge_duplicate(p_candidate bigint, p_keep uuid, p_admin uuid) returns void
language plpgsql set search_path = '' as $$
declare
  c public.duplicate_candidates;
  drop_id uuid;
begin
  select * into c from public.duplicate_candidates where id = p_candidate and status = 'pending' for update;
  if not found then raise exception 'candidato inexistente ou já revisado'; end if;
  if p_keep not in (c.a_id, c.b_id) then raise exception 'registro mantido não pertence ao par'; end if;
  if exists (select 1 from public.accommodations where id = p_keep and merged_into is not null) then
    raise exception 'registro mantido já foi agrupado com outro';
  end if;
  drop_id := case when p_keep = c.a_id then c.b_id else c.a_id end;
  update public.accommodations set merged_into = p_keep where id = drop_id;
  update public.duplicate_candidates set status = 'merged', reviewed_by = p_admin, reviewed_at = now() where id = p_candidate;
end;
$$;

-- Desfaz o agrupamento e devolve o par para a fila.
create function public.unmerge_duplicate(p_candidate bigint, p_admin uuid) returns void
language plpgsql set search_path = '' as $$
declare
  c public.duplicate_candidates;
begin
  select * into c from public.duplicate_candidates where id = p_candidate and status = 'merged' for update;
  if not found then raise exception 'candidato não está agrupado'; end if;
  update public.accommodations set merged_into = null
   where (id = c.a_id and merged_into = c.b_id) or (id = c.b_id and merged_into = c.a_id);
  update public.duplicate_candidates set status = 'pending', reviewed_by = p_admin, reviewed_at = now() where id = p_candidate;
end;
$$;

-- Números do painel em uma consulta.
create function public.admin_overview() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'admins', (select count(*) from public.profiles where role = 'admin'),
    'accommodations', (select count(*) from public.accommodations where merged_into is null and moderation = 'publicado'),
    'pending_listings', (select count(*) from public.accommodations where moderation = 'pendente'),
    'attractions', (select count(*) from public.attractions where merged_into is null),
    'pending_duplicates', (select count(*) from public.duplicate_candidates where status = 'pending'),
    'reviews', (select count(*) from public.reviews),
    'reviews_7d', (select count(*) from public.reviews where created_at > now() - interval '7 days'),
    'favorites', (select count(*) from public.favorites),
    'itineraries', (select count(*) from public.itineraries),
    'alerts', (select count(*) from public.alerts where active),
    'searches_7d', (select count(*) from public.searches where created_at > now() - interval '7 days'),
    'collections_7d', (select count(*) from public.collection_logs where started_at > now() - interval '7 days'),
    'collection_errors_7d', (select count(*) from public.collection_logs where status = 'error' and started_at > now() - interval '7 days'),
    'avg_collection_s_7d', (select round(avg(extract(epoch from finished_at - started_at))::numeric, 1)
                              from public.collection_logs where finished_at is not null and started_at > now() - interval '7 days'),
    'cells_error', (select count(*) from public.collection_cells where status = 'erro')
  );
$$;

-- Pesquisas mais feitas no período, sem identificar quem pesquisou.
create function public.admin_top_searches(p_days integer) returns table (label text, total bigint, last_at timestamptz)
language sql stable set search_path = '' as $$
  select s.label, count(*), max(s.created_at)
  from public.searches s
  where s.created_at > now() - make_interval(days => p_days)
  group by s.label
  order by count(*) desc, max(s.created_at) desc
  limit 50;
$$;

revoke execute on function public.merge_duplicate, public.unmerge_duplicate, public.admin_overview, public.admin_top_searches
  from public, anon, authenticated;
