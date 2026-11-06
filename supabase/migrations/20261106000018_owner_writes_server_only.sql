-- O responsável grava só pelo servidor (createListing/updateListing com a secret key, depois de conferir o usuário).
-- Pela sessão ele não grava mais hospedagem, oferta, comodidade nem fonte: as políticas de escrita perdem o sentido.
drop policy "dono cadastra" on public.accommodations;
drop policy "dono edita" on public.accommodations;
drop policy "dono gerencia" on public.accommodation_amenities;
drop policy "dono gerencia" on public.accommodation_offers;
drop policy "dono registra fonte" on public.source_records;

-- Revogar na tabela também revoga os grants por coluna da migration 20261030000005.
revoke insert, update on public.accommodations from authenticated, anon;
revoke insert, update, delete on public.accommodation_offers, public.accommodation_amenities, public.source_records from authenticated, anon;
