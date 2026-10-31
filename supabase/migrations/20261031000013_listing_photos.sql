-- Fotos enviadas pelo próprio estabelecimento (fonte autorizada).
-- Gravação só pelo servidor (service role) depois de conferir o dono; o público só lê.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create table public.accommodation_photos (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  url text not null,
  position smallint not null default 0,
  rights_confirmed boolean not null check (rights_confirmed),  -- o dono declarou ter direito de uso
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index accommodation_photos_acc_idx on public.accommodation_photos (accommodation_id, position);

alter table public.accommodation_photos enable row level security;
-- Mesmas regras de visibilidade da hospedagem: publicada, ou do próprio dono, ou admin.
create policy "leitura" on public.accommodation_photos for select using (
  exists (select 1 from public.accommodations a where a.id = accommodation_id
          and (a.moderation = 'publicado' or a.owner_id = (select auth.uid()) or (select public.is_admin()))));
revoke insert, update, delete on public.accommodation_photos from anon, authenticated;
