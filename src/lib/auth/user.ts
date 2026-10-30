import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string | undefined; displayName: string | null; role: "user" | "admin" };

// Única porta de leitura da sessão (Data Access Layer). Retorna null se não houver login.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  await connection(); // sessão é sempre por requisição; o cliente Supabase usa Date.now()
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", claims.sub)
    .single();

  return {
    id: claims.sub,
    email: claims.email as string | undefined,
    displayName: profile?.display_name ?? null,
    role: profile?.role ?? "user",
  };
}
