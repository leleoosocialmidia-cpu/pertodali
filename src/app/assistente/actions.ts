"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rate-limit";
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

  // Cota gratuita da IA é pequena: limite por visitante.
  if (!rateLimit(`ai:${clientIp(await headers())}`, 8, 60 * 60 * 1000)) {
    return { request: pedido.data, triesLeft: left, result: { ok: false, error: "Você atingiu o limite de pedidos ao assistente nesta hora. Use a busca ou tente mais tarde." } };
  }

  const request = ajuste.success && ajuste.data ? `${pedido.data}\nAjuste: ${ajuste.data}` : pedido.data;
  const result = await runAssistant(request);
  // Só conta o pedido que deu resposta: erro da IA não consome a degustação.
  if (result.ok && !user.premium) await createAdminClient().from("assistant_uses").insert({ user_id: user.id });
  return { request, result, triesLeft: result.ok && left !== null ? left - 1 : left };
}
