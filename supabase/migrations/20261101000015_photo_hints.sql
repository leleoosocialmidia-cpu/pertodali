-- Indicação de foto que o próprio OpenStreetMap traz (wikimedia_commons=File:/Category: ou image= apontando para o Commons).
-- O servidor resolve a indicação (com checagem de licença) e apaga a dica depois de usar.
alter table public.accommodations add column photo_hint text;
alter table public.attractions add column photo_hint text;

create function public.osm_photo_hint(p_tags jsonb) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_tags ->> 'wikimedia_commons' ~* '^(File|Category):' then left(p_tags ->> 'wikimedia_commons', 300)
    when p_tags ->> 'image' ~* '^https?://(upload|commons)\.wikimedia\.org/' then left(p_tags ->> 'image', 300)
  end;
$$;

create or replace function public.apply_osm_details() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tags jsonb := coalesce(new.raw -> 'tags', new.raw);
  qid text := case when tags ->> 'wikidata' ~ '^Q[0-9]+$' then tags ->> 'wikidata' end;
  hint text := public.osm_photo_hint(tags);
begin
  if new.accommodation_id is not null then
    update public.accommodations
       set details = public.osm_details(tags), wikidata_id = coalesce(wikidata_id, qid),
           photo_hint = case when photo_url is null then hint end
     where id = new.accommodation_id;
  elsif new.attraction_id is not null then
    update public.attractions
       set details = public.osm_details(tags), wikidata_id = coalesce(wikidata_id, qid),
           photo_hint = case when photo_url is null then hint end
     where id = new.attraction_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.apply_osm_details() from public, anon, authenticated;

-- Só os registros que têm a indicação (reescrever todos incharia o banco à toa).
update public.source_records set raw = raw
 where integration_id = 'osm' and public.osm_photo_hint(raw -> 'tags') is not null;
