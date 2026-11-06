-- LGPD: pedido de reivindicação parado há mais de 60 dias é recusado e perde telefone e comprovação.
-- Mesmo corpo de 20261030000010_retention.sql, com o bloco de listing_claims no fim.
create or replace function public.run_retention() returns jsonb
language plpgsql set search_path = '' as $$
declare
  result jsonb := '{}';
  n integer;
begin
  -- Coleta interrompida (servidor reiniciado ou tempo esgotado) não fica "em andamento" para sempre.
  update public.collection_logs set status = 'error', error = 'interrompida', finished_at = now()
   where status = 'running' and started_at < now() - interval '1 hour';

  delete from public.collection_logs where started_at < now() - interval '90 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('collection_logs', n);

  delete from public.geocode_cache where created_at < now() - interval '90 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('geocode_cache', n);

  delete from public.road_distance_cache where created_at < now() - interval '90 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('road_distance_cache', n);

  delete from public.notifications
   where (read_at is not null and read_at < now() - interval '90 days') or created_at < now() - interval '1 year';
  get diagnostics n = row_count; result := result || jsonb_build_object('notifications', n);

  delete from public.searches where created_at < now() - interval '1 year';
  get diagnostics n = row_count; result := result || jsonb_build_object('searches', n);

  delete from public.outbound_clicks where created_at < now() - interval '13 months';
  get diagnostics n = row_count; result := result || jsonb_build_object('outbound_clicks', n);

  delete from public.sponsorships where ends_at < now() - interval '2 years';
  get diagnostics n = row_count; result := result || jsonb_build_object('sponsorships', n);

  delete from public.admin_audit where created_at < now() - interval '2 years';
  get diagnostics n = row_count; result := result || jsonb_build_object('admin_audit', n);

  update public.listing_claims
     set status = 'rejeitado', review_note = 'Pedido expirou sem análise', reviewed_at = now(), contact_phone = null, evidence = null
   where status = 'pendente' and created_at < now() - interval '60 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('listing_claims_expired', n);

  return result;
end;
$$;
revoke execute on function public.run_retention from public, anon, authenticated;
