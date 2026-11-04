-- Pedido de um usuário para assumir uma hospedagem que veio de fonte aberta.
-- O cliente só lê os próprios pedidos; gravação e decisão só no servidor.
create table public.listing_claims (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  relation text not null check (relation in ('proprietario', 'gerente', 'funcionario')),
  -- Só servem para a análise: são apagados quando o pedido é decidido.
  contact_phone text check (char_length(contact_phone) between 8 and 30),
  evidence text check (char_length(evidence) between 10 and 1000),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'rejeitado')),
  review_note text check (char_length(review_note) <= 200),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'pendente' or (contact_phone is not null and evidence is not null))
);
create unique index listing_claims_one_pending on public.listing_claims (accommodation_id, user_id) where status = 'pendente';
create index listing_claims_pending_idx on public.listing_claims (created_at) where status = 'pendente';
create index listing_claims_user_idx on public.listing_claims (user_id, created_at desc);

alter table public.listing_claims enable row level security;
create policy "dono do pedido lê" on public.listing_claims for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.listing_claims from anon, authenticated;
grant select on public.listing_claims to authenticated;

-- Decide o pedido de uma vez só: dois admins (ou dois pedidos) não conseguem dar o mesmo lugar a duas pessoas.
create function public.review_listing_claim(p_claim uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.listing_claims;
  place record;
begin
  select * into c from public.listing_claims where id = p_claim and status = 'pendente' for update;
  if not found then raise exception 'pedido já analisado'; end if;
  select slug, name into place from public.accommodations where id = c.accommodation_id;

  if p_approve then
    update public.accommodations set owner_id = c.user_id
     where id = c.accommodation_id and owner_id is null and merged_into is null;
    if not found then raise exception 'cadastro já tem responsável'; end if;
    insert into public.source_records (integration_id, external_id, accommodation_id, info_type)
    values ('owner', c.accommodation_id::text, c.accommodation_id, 'hospedagem')
    on conflict (integration_id, external_id) do nothing;
    update public.listing_claims
       set status = 'rejeitado', review_note = 'Outro responsável foi confirmado.', reviewed_at = now(), contact_phone = null, evidence = null
     where accommodation_id = c.accommodation_id and status = 'pendente' and id <> p_claim;
  end if;

  update public.listing_claims
     set status = case when p_approve then 'aprovado' else 'rejeitado' end,
         review_note = p_note, reviewed_at = now(), contact_phone = null, evidence = null
   where id = p_claim;
  insert into public.notifications (user_id, title, body, link)
  values (c.user_id,
          case when p_approve then 'Cadastro liberado' else 'Pedido de cadastro não aprovado' end,
          case when p_approve then place.name || ': agora você pode enviar fotos e completar as informações.'
               else place.name || coalesce(': ' || p_note, '.') end,
          case when p_approve then '/hospedagem/' || place.slug else '/reivindicar/' || place.slug end);
end;
$$;
revoke execute on function public.review_listing_claim(uuid, boolean, text) from public, anon, authenticated;
