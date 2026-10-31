import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDateTime } from "@/lib/format";
import { confidenceLabel, VERIFICATION_LABELS } from "@/lib/verification";
import { Thumb } from "@/components/PlaceMedia";
import { SaveComparison } from "./SaveComparison";

export const metadata = { title: "Comparar hospedagens" };

const ids = z.preprocess((v) => (v === undefined ? [] : [v].flat()), z.array(z.uuid()).min(2).max(4));

export default function Page({ searchParams }: PageProps<"/comparar">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <h1 className="mb-4 text-2xl font-semibold">Comparar hospedagens</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Compare searchParams={searchParams} /></Suspense>
    </main>
  );
}

type Offer = { price: number | null; price_basis: string | null; conditions: string | null; verification_status: string; last_checked_at: string; integrations: { name: string } };

async function Compare({ searchParams }: Pick<PageProps<"/comparar">, "searchParams">) {
  const parsed = ids.safeParse((await searchParams).ids);
  if (!parsed.success) return <p>Escolha de 2 a 4 hospedagens em <Link href="/conta/favoritos" className="underline">Favoritos</Link>.</p>;

  const supabase = await createClient();
  const { data } = await supabase
    .from("accommodations")
    .select("id, slug, name, city, state, photo_url, rating, rating_count, max_guests, confidence, verification_status, last_checked_at, accommodation_types(label), accommodation_amenities(amenities(id, label)), accommodation_offers(price, price_basis, conditions, verification_status, last_checked_at, integrations(name))")
    .in("id", parsed.data);
  const rows = parsed.data.map((id) => data?.find((d) => d.id === id)).filter((r) => !!r);
  if (rows.length < 2) return <p>Hospedagens não encontradas.</p>;

  const amenityLabels = new Map<string, string>();
  rows.forEach((r) => (r.accommodation_amenities as unknown as { amenities: { id: string; label: string } }[]).forEach((x) => amenityLabels.set(x.amenities.id, x.amenities.label)));
  const has = (r: (typeof rows)[number], id: string) => (r.accommodation_amenities as unknown as { amenities: { id: string } }[]).some((x) => x.amenities.id === id);
  const cell = "border-b border-zinc-200 px-3 py-2 align-top dark:border-zinc-800";

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr><th className={cell}></th>{rows.map((r) => <th key={r.id} className={cell}><div className="flex flex-col gap-1"><Thumb url={r.photo_url} size={64} /><Link href={`/hospedagem/${r.slug}`} className="underline">{r.name}</Link></div></th>)}</tr>
          </thead>
          <tbody>
            <tr><th className={cell}>Tipo</th>{rows.map((r) => <td key={r.id} className={cell}>{(r.accommodation_types as unknown as { label: string } | null)?.label}</td>)}</tr>
            <tr><th className={cell}>Local</th>{rows.map((r) => <td key={r.id} className={cell}>{[r.city, r.state].filter(Boolean).join(" · ") || "—"}</td>)}</tr>
            <tr>
              <th className={cell}>Preços</th>
              {rows.map((r) => (
                <td key={r.id} className={cell}>
                  {(r.accommodation_offers as unknown as Offer[]).filter((o) => o.price != null).map((o, i) => (
                    <p key={i}><strong>{formatBRL(Number(o.price))}</strong> {o.price_basis} · {o.integrations.name}{o.conditions && ` · ${o.conditions}`} <span className="text-zinc-500">({VERIFICATION_LABELS[o.verification_status]}, {formatDateTime(o.last_checked_at)})</span></p>
                  ))}
                  {!(r.accommodation_offers as unknown as Offer[]).some((o) => o.price != null) && <span className="text-zinc-500">Sem preço informado</span>}
                </td>
              ))}
            </tr>
            <tr><th className={cell}>Nota dos usuários</th>{rows.map((r) => <td key={r.id} className={cell}>{r.rating != null ? `${Number(r.rating).toLocaleString("pt-BR")} (${r.rating_count})` : "—"}</td>)}</tr>
            <tr><th className={cell}>Hóspedes</th>{rows.map((r) => <td key={r.id} className={cell}>{r.max_guests ?? "—"}</td>)}</tr>
            {[...amenityLabels].map(([id, label]) => (
              <tr key={id}><th className={cell}>{label}</th>{rows.map((r) => <td key={r.id} className={cell}>{has(r, id) ? "Sim" : "Não informado"}</td>)}</tr>
            ))}
            <tr><th className={cell}>Confiabilidade</th>{rows.map((r) => <td key={r.id} className={cell}>{confidenceLabel(Number(r.confidence))} · {VERIFICATION_LABELS[r.verification_status]} · {formatDateTime(r.last_checked_at)}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">&quot;Não informado&quot; significa que nenhuma fonte informou a comodidade — não que ela não exista.</p>
      <SaveComparison ids={rows.map((r) => r.id)} />
    </div>
  );
}
