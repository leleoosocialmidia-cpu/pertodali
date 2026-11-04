"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/modules/users/actions";

const MAX_PER_DAY = 5;

const schema = z.object({
  accommodation_id: z.uuid(),
  relation: z.enum(["proprietario", "gerente", "funcionario"], "Informe seu vínculo com o lugar."),
  contact_phone: z.string().trim().min(8, "Informe um telefone com DDD.").max(30),
  evidence: z.string().trim().min(10, "Conte como podemos confirmar seu vínculo.").max(1000),
});

export async function requestClaim(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Entre na sua conta para continuar." };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  if (form.get("declaro") !== "on") return { error: "Confirme que as informações são verdadeiras." };

  const db = createAdminClient();
  const { data: place } = await db.from("accommodations").select("owner_id, moderation, merged_into").eq("id", parsed.data.accommodation_id).maybeSingle();
  if (!place || place.owner_id || place.merged_into || place.moderation !== "publicado") return { error: "Este cadastro não pode ser reivindicado." };

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await db.from("listing_claims").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_DAY) return { error: "Limite de pedidos por dia atingido. Tente novamente amanhã." };

  const { error } = await db.from("listing_claims").insert({ ...parsed.data, user_id: user.id });
  if (error?.code === "23505") return { error: "Você já tem um pedido em análise para este lugar." };
  if (error) {
    console.error(error);
    return { error: "Não foi possível enviar. Tente novamente." };
  }
  refresh();
  return { message: "Pedido enviado." };
}
