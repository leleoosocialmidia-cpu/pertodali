-- Plano Premium: validade concedida no servidor (painel admin agora; pagamento online depois).
-- O usuário lê a própria data (política de leitura do perfil), mas não altera: o grant de update cobre só display_name e preferences.
alter table public.profiles add column premium_until timestamptz;

-- Usos do assistente de IA, para a degustação gratuita. Só o servidor grava; o usuário lê os próprios (exportação LGPD).
create table public.assistant_uses (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  used_at timestamptz not null default now()
);
create index assistant_uses_user_idx on public.assistant_uses (user_id);
alter table public.assistant_uses enable row level security;
revoke all on public.assistant_uses from anon, authenticated;
grant select on public.assistant_uses to authenticated;
create policy "lê os próprios usos" on public.assistant_uses for select to authenticated using (user_id = (select auth.uid()));

-- Tamanho do banco, para a varredura nacional parar antes do limite do plano grátis (500 MB).
create function public.db_size_bytes() returns bigint
language sql stable security definer set search_path = '' as $$ select pg_database_size(current_database()) $$;
revoke execute on function public.db_size_bytes() from public, anon, authenticated;
