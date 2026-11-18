-- Limite de pedidos guardado no banco: vale para todas as instâncias do servidor na Vercel
-- (o Map em memória de src/lib/rate-limit.ts é por instância). Só o servidor chama.
create table public.rate_limits (
  key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- Conta um pedido na janela da chave e diz se ainda está dentro do limite. O upsert é atômico:
-- pedidos simultâneos de várias instâncias não passam juntos do limite.
create function public.rate_limit_hit(p_key text, p_limit integer, p_window_ms integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  insert into public.rate_limits as r (key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_ms / 1000.0))
  on conflict (key) do update set
    hits = case when r.reset_at <= now() then 1 else r.hits + 1 end,
    reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
  returning hits into n;
  -- limpeza leve: janelas vencidas há mais de um dia
  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now() - interval '1 day';
  end if;
  return n <= p_limit;
end $$;
revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
