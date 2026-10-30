"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { runAssistant, type AssistantResult } from "@/modules/ai/assistant";

export type AssistantState = { request: string; result: AssistantResult | null };

export async function askAssistant(prev: AssistantState, form: FormData): Promise<AssistantState> {
  const pedido = z.string().trim().max(1000).safeParse(form.get("pedido"));
  const ajuste = z.string().trim().max(500).safeParse(form.get("ajuste") ?? "");
  if (!pedido.success || pedido.data.length < 5) return { request: prev.request, result: { ok: false, error: "Descreva a viagem em pelo menos uma frase (até 1000 caracteres)." } };

  // Cota gratuita da IA é pequena: limite por visitante.
  if (!rateLimit(`ai:${clientIp(await headers())}`, 8, 60 * 60 * 1000)) {
    return { request: pedido.data, result: { ok: false, error: "Você atingiu o limite de pedidos ao assistente nesta hora. Use a busca ou tente mais tarde." } };
  }

  const request = ajuste.success && ajuste.data ? `${pedido.data}\nAjuste: ${ajuste.data}` : pedido.data;
  return { request, result: await runAssistant(request) };
}
