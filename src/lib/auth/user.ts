import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string | undefined; displayName: string | null; role: "user" | "admin"; premiumUntil: string | null; premium: boolean };

// Única porta de leitura da sessão (Data Access Layer). Retorna null se não houver login.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, role, premium_until")
    .eq("id", claims.sub)
    .single();

  const role = profile?.role ?? "user";
  const premiumUntil = (profile?.premium_until as string | null) ?? null;
  return {
    id: claims.sub,
    email: claims.email as string | undefined,
    displayName: profile?.display_name ?? null,
    role,
    premiumUntil,
    // A equipe usa tudo para testar e dar suporte.
    premium: role === "admin" || (!!premiumUntil && new Date(premiumUntil) > new Date()),
  };
}
