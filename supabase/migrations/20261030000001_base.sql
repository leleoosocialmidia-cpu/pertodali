-- Base: extensões, tipos, perfis e papel de administrador.

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.user_role as enum ('user', 'admin');

-- Estados de confiabilidade exigidos pelo requisito 21.
create type public.verification_status as enum (
  'confirmado_fonte',
  'site_oficial',
  'publicacao',
  'nao_verificado',
  'desatualizado',
  'indisponivel',
  'fonte_inacessivel'
);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  role public.user_role not null default 'user',
  preferences jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(new.raw_user_meta_data ->> 'display_name', 80));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;

create policy "perfil: dono lê" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

create policy "perfil: dono edita" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Ninguém promove a si mesmo: só estas colunas são editáveis pelo cliente.
-- Troca de papel acontece no servidor com a service role (painel admin, fase 8).
revoke update on public.profiles from authenticated, anon;
grant update (display_name, preferences) on public.profiles to authenticated;
