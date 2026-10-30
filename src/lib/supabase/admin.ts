import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// Ignora RLS: usar só no servidor, para caches, coletores e painel admin.
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY ausente");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } });
}
