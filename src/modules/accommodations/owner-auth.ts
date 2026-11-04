import "server-only";
import { getCurrentUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";

// Dono do cadastro (ou admin). A leitura passa pelo RLS com a sessão do usuário; a gravação usa a service role.
export async function authorizeOwner(accommodationId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role === "admin") return user;
  const { data } = await (await createClient()).from("accommodations").select("id").eq("id", accommodationId).eq("owner_id", user.id).maybeSingle();
  return data ? user : null;
}
