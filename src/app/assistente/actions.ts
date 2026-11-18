"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp } from "@/lib/rate-limit";
import { rateLimitShared } from "@/lib/rate-limit-shared";
import { getCurrentUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";
import { FREE } from "@/modules/plans/limits";
import { runAssistant, type AssistantResult } from "@/modules/ai/assistant";

export type AssistantState = { request: string; result: AssistantResult | null; triesLeft?: number | null };

// Quantos pedidos grátis o usuário ainda tem (null = sem limite, Premium).
export async function assistantTriesLeft(userId: string, premium: boolean): Promise<number | null> {
  if (premium) return null;
  const { count } = await createAdminClient().from("assistant_uses").select("id", { count: "exact", head: true }).eq("user_id", userId);
  return Math.max(0, FREE.assistantTries - (count ?? 0));
}

export async function askAssistant(prev: AssistantState, form: FormData): Promise<AssistantState> {
  const pedido = z.string().trim().max(1000).safeParse(form.get("pedido"));
  const ajuste = z.string().trim().max(500).safeParse(form.get("ajuste") ?? "");
  if (!pedido.success || pedido.data.length < 5) return { ...prev, result: { ok: false, error: "Descreva a viagem em pelo menos uma frase (até 1000 caracteres)." } };

  // O assistente é do Premium; o plano grátis tem uma degustação. A checagem é aqui, não só na tela.
  const user = await getCurrentUser();
  if (!user) return { ...prev, result: { ok: false, error: "Entre na sua conta para usar o assistente." } };
  const left = await assistantTriesLeft(user.id, user.premium);
  if (left !== null && left <= 0) return { ...prev, triesLeft: 0, result: { ok: false, error: "Seus pedidos grátis acabaram. O assistente continua disponível no Premium." } };

  // Cota gratuita da IA é pequena: limite por visitante, guardado no banco (vale para todas as instâncias).
  if (!(await rateLimitShared(`ai:${clientIp(await headers())}`, 8, 60 * 60 * 1000))) {
    return { request: pedido.data, triesLeft: left, result: { ok: false, error: "Você atingiu o limite de pedidos ao assistente nesta hora. Use a busca ou tente mais tarde." } };
  }

  // Reserva o uso ANTES de chamar a IA: pedidos simultâneos não passam todos pela contagem.
  const reserved = user.premium ? null : await reserveFreeUse(user.id);
  if (reserved === false) return { ...prev, triesLeft: 0, result: { ok: false, error: "Seus pedidos grátis acabaram. O assistente continua disponível no Premium." } };

  const request = ajuste.success && ajuste.data ? `${pedido.data}\nAjuste: ${ajuste.data}` : pedido.data;
  const result = await runAssistant(request).catch((): AssistantResult => ({ ok: false, error: "O assistente não respondeu. Tente de novo." }));
  // Erro da IA não consome a degustação: devolve a reserva.
  if (!result.ok && typeof reserved === "number") await createAdminClient().from("assistant_uses").delete().eq("id", reserved);
  return { request, result, triesLeft: result.ok && left !== null ? left - 1 : left };
}

/** Grava o uso e confere a contagem depois. Se passou do limite, apaga o próprio registro e recusa.
 *  Pedidos simultâneos no último uso podem ser recusados juntos, mas nunca passam do limite. */
async function reserveFreeUse(userId: string): Promise<number | false> {
  const db = createAdminClient();
  const { data, error } = await db.from("assistant_uses").insert({ user_id: userId }).select("id").single();
  if (error || !data) throw new Error(`assistant_uses: ${error?.message ?? "sem id"}`);
  const { count } = await db.from("assistant_uses").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) <= FREE.assistantTries) return data.id as number;
  await db.from("assistant_uses").delete().eq("id", data.id);
  return false;
}
