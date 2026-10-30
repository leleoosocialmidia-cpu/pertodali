import "server-only";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";

// Toda página e ação do painel passa por aqui; layouts não bastam (não re-renderizam na navegação).
// Quem não é admin recebe 404, sem revelar que o painel existe.
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") notFound();
  return { db: createAdminClient(), adminId: user.id };
}
