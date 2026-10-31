import Link from "next/link";
import { card } from "@/lib/ui";
import { Suspense } from "react";
import { formatDistance, openingHoursPtBr } from "@/modules/geo/coords";
import { buildItinerary, itineraryParams } from "@/modules/itinerary/build";
import { SaveItinerary } from "./SaveItinerary";
import { RouteMap } from "./RouteMap";
import { Thumb } from "@/components/PlaceMedia";
import { ShareButton } from "./ShareButton";

export const metadata = { title: "Roteiro" };

export default function Page({ searchParams }: PageProps<"/roteiro">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Montando o roteiro…</p>}>
        <Itinerary searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Itinerary({ searchParams }: Pick<PageProps<"/roteiro">, "searchParams">) {
  const raw = await searchParams;
  const parsed = itineraryParams.safeParse(raw);
  if (!parsed.success) {
    return <p>Informe o ponto de partida. <Link href="/assistente" className="underline">Use o assistente</Link> ou <Link href="/explorar" className="underline">explore uma região</Link>.</p>;
  }
  const p = parsed.data;
  const { plan, places, labels: label, hours: details } = await buildItinerary(p);
  const query = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => [v].flat().filter((x): x is string => typeof x === "string").map((x) => [k, x])));
  const without = (slug: string) => { const q = new URLSearchParams(query); q.append("sem", slug); return `/roteiro?${q}`; };

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Roteiro de {p.dias} dia(s) a partir de {p.label}</h1>
          <p className="text-sm text-zinc-500">
            Saída e volta ao ponto de partida, das 09:00 às 18:00. Deslocamentos estimados pela distância (fator de estrada 1,4 a 35 km/h) e permanência média por tipo de atração.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveItinerary query={query.toString()} defaultName={`${p.dias} dia(s) em ${p.label}`} />
          <ShareButton />
          <form action="/roteiro" className="flex items-center gap-1 text-sm">
            {[...query].filter(([k]) => k !== "dias").map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}
            <label htmlFor="dias">Dias</label>
            <select id="dias" name="dias" defaultValue={p.dias} className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d}>{d}</option>)}
            </select>
            <button className="rounded-md border border-zinc-300 px-3 py-1.5 dark:border-zinc-700">Refazer</button>
          </form>
        </div>
      </header>

      {places.length === 0 && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Ainda não há atrações coletadas nesta área. <Link href={`/explorar?lat=${p.lat}&lng=${p.lng}&r=${p.r}&label=${encodeURIComponent(p.label)}`} className="underline">Abra a região no Explorar</Link> para iniciar a coleta e volte em alguns minutos.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ol className="flex flex-col gap-6">
          {plan.days.map((d) => (
            <li key={d.day} className={card}>
              <h2 className="text-2xl">Dia {d.day} <span className="text-sm font-normal text-zinc-500">· ~{d.totalKm.toLocaleString("pt-BR")} km no total</span></h2>
              {d.stops.length === 0 ? (
                <p className="text-sm text-zinc-500">Dia livre (sem mais atrações compatíveis por perto).</p>
              ) : (
                <ol className="mt-4 flex flex-col gap-4 border-l-2 border-emerald-700 pl-5">
                  {d.stops.map((s) => (
                    <li key={s.place.id} className="flex gap-3 text-sm">
                      <Thumb url={s.place.photo_url} size={64} />
                      <div className="min-w-0">
                      <p className="text-zinc-500"><span className="font-semibold text-emerald-800 dark:text-emerald-300">{s.arrive}–{s.leave}</span> · {s.travelMin} min de deslocamento ({s.travelKm.toLocaleString("pt-BR")} km)</p>
                      <Link href={`/atracao/${s.place.slug}`} className="font-medium hover:underline">{s.place.name}</Link>{" "}
                      <span className="text-zinc-500">· {label.get(s.place.category)} · ~{s.visitMin} min</span>
                      {details.get(s.place.id) && <p className="text-zinc-500">Horário informado: {openingHoursPtBr(details.get(s.place.id)!)} (confirme)</p>}
                      {s.place.fee && <p className="text-zinc-500">Entrada {s.place.fee === "gratuito" ? "gratuita" : "paga"} (não verificado)</p>}
                      <Link href={without(s.place.slug)} className="block text-xs text-red-700 underline dark:text-red-400">remover do roteiro</Link>
                      </div>
                    </li>
                  ))}
                  <li className="text-sm text-zinc-500">Volta ao ponto de partida: {formatDistance(d.returnKm * 1000)}</li>
                </ol>
              )}
            </li>
          ))}
        </ol>
        <div className="h-[60vh] lg:sticky lg:top-4">
          <RouteMap start={{ lat: p.lat, lng: p.lng }} points={plan.days.flatMap((d) => d.stops.map((s) => ({ id: s.place.id, name: `Dia ${d.day} – ${s.place.name}`, lat: s.place.lat, lng: s.place.lng })))} />
        </div>
      </div>

      {plan.leftover.length > 0 && (
        <p className="text-sm text-zinc-500">Ficaram de fora por falta de tempo: {plan.leftover.slice(0, 8).map((l) => l.name).join(", ")}{plan.leftover.length > 8 && "…"}.</p>
      )}
    </article>
  );
}
