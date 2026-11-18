import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Limite guardado no banco (migração 20261117000020): vale para todas as instâncias do servidor.
 * Se o banco falhar ou a migração ainda não estiver aplicada, cai no limite em memória (por instância).
 */
export async function rateLimitShared(key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_ms: windowMs });
    if (!error && typeof data === "boolean") return data;
    if (error) console.error("rate_limit_hit", error.message);
  } catch (e) {
    console.error("rate_limit_hit", e);
  }
  return rateLimit(key, limit, windowMs);
}
