-- Funções de gatilho não precisam ficar expostas via /rest/v1/rpc (apontado pelo Security Advisor do Supabase).
-- O privilégio EXECUTE só é verificado ao criar o gatilho, então os gatilhos continuam funcionando.
revoke execute on function
  public.handle_new_user(), public.notify_price_alerts(), public.prune_searches(),
  public.record_price_change(), public.refresh_rating()
from public, anon, authenticated;
