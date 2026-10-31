"use client";

import Link from "next/link";
import { field } from "@/lib/ui";
import { useActionState } from "react";
import { formatDistance } from "@/modules/geo/coords";
import { formatBRL } from "@/lib/format";
import type { Pick } from "@/modules/ai/assistant";
import { askAssistant, type AssistantState } from "./actions";

const EXAMPLE = "Quero viajar com minha namorada, gastar até R$ 1.500 em três dias, encontrar uma pousada tranquila com piscina e conhecer atrações naturais perto de Campos do Jordão.";
const box = `${field} w-full text-base`;

export function Assistant({ triesLeft }: { triesLeft: number | null }) {
  const [state, action, pending] = useActionState<AssistantState, FormData>(askAssistant, { request: "", result: null, triesLeft });
  const r = state.result;
  const left = state.triesLeft ?? null;

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-3">
        <label htmlFor="pedido" className="text-sm font-medium">Descreva a viagem</label>
        <textarea id="pedido" name="pedido" rows={4} maxLength={1000} required defaultValue={state.request.split("\nAjuste:")[0] || ""} placeholder={EXAMPLE} className={box} />
        {r?.ok && (
          <>
            <label htmlFor="ajuste" className="text-sm font-medium">Ajustar a pesquisa (opcional)</label>
            <input id="ajuste" name="ajuste" maxLength={500} placeholder="Ex.: prefiro chalé; aumente o raio para 80 km" className={box} />
          </>
        )}
        <p className="text-xs text-zinc-500">
          O texto é enviado ao Google Gemini para interpretação (no plano gratuito pode ser usado para melhorar os modelos).
          Não inclua nomes, documentos ou contatos — e-mails, telefones e CPFs são removidos automaticamente.
        </p>
        {left !== null && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {left > 0 ? `Degustação do Premium: ${left === 1 ? "resta 1 pedido grátis" : `restam ${left} pedidos grátis`}.` : "Seus pedidos grátis acabaram."}{" "}
            <Link href="/premium" className="font-medium text-emerald-700 underline dark:text-emerald-400">Conheça o Premium</Link>
          </p>
        )}
        <button type="submit" disabled={pending || left === 0} className="self-start rounded-xl bg-amber-700 px-5 py-2.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-60">
          {pending ? "Pensando…" : r?.ok ? "Refazer com ajuste" : "Pedir sugestões"}
        </button>
      </form>

      {r && !r.ok && <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{r.error}</p>}

      {r?.ok && (
        <section aria-live="polite" className={`flex flex-col gap-6 ${pending ? "opacity-60" : ""}`}>
          <div>
            <h2 className="mb-2 font-semibold">O que entendi</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {[
                `Destino: ${r.center.label}`,
                `Raio: ${r.radiusKm} km`,
                r.intent.noites && `${r.intent.noites} noite(s)`,
                r.intent.data_entrada && `Entrada: ${new Date(r.intent.data_entrada + "T12:00").toLocaleDateString("pt-BR")}`,
                r.intent.hospedes && `${r.intent.hospedes} hóspede(s)`,
                r.intent.orcamento_total_brl && `Orçamento: ${formatBRL(r.intent.orcamento_total_brl)}`,
                ...r.intent.tipos_hospedagem, ...r.intent.comodidades, ...r.intent.categorias_atracao, ...r.intent.preferencias,
              ].filter(Boolean).map((chip) => (
                <li key={String(chip)} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{String(chip).replace(/_/g, " ")}</li>
              ))}
            </ul>
          </div>

          {r.summary && (
            <p>{r.summary} <span className="text-xs text-zinc-500">(texto gerado por IA a partir dos dados abaixo)</span></p>
          )}
          {r.notes.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-zinc-600 dark:text-zinc-400">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          )}

          <Picks title="Hospedagens sugeridas" items={r.accommodations} base="/hospedagem" />
          <Picks title="Atrações sugeridas" items={r.attractions} base="/atracao" />

          <div className="flex flex-wrap gap-3">
            <Link href={r.roteiroUrl} className="rounded-xl bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800">Montar roteiro</Link>
            <Link href={r.explorarUrl} className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Ver tudo no mapa e ajustar filtros</Link>
          </div>
        </section>
      )}
    </div>
  );
}

function Picks({ title, items, base }: { title: string; items: Pick[]; base: string }) {
  return (
    <div>
      <h2 className="mb-2 font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhuma opção encontrada na área com os dados disponíveis.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              {p.photo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo_url} alt="" loading="lazy" className="mb-1 aspect-video w-full rounded-md object-cover" />
              )}
              <Link href={`${base}/${p.slug}`} className="font-medium hover:underline">{p.name}</Link>
              <span className="text-sm text-zinc-500">{[p.label, p.city, formatDistance(p.distance_m)].filter(Boolean).join(" · ")}</span>
              {base === "/hospedagem" && (
                <span className="text-sm">{p.min_price != null ? <>a partir de <strong>{formatBRL(p.min_price)}</strong>/diária</> : "Preço não informado"}</span>
              )}
              {p.motivo && <p className="text-sm text-zinc-700 dark:text-zinc-300">{p.motivo}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
