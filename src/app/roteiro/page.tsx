import Link from "next/link";
import Form from "next/form";
import { btn, btnPrimary, card, field } from "@/lib/ui";
import { Suspense } from "react";
import { formatDistance, openingHoursPtBr } from "@/modules/geo/coords";
import { buildItinerary, itineraryParams, MAX_OPTIONS } from "@/modules/itinerary/build";
import { SaveItinerary } from "./SaveItinerary";
import { RouteMap } from "./RouteMap";
import { Thumb } from "@/components/PlaceMedia";
import { PrintButton, ShareButton } from "./ShareButton";
import { visitMinutes } from "@/modules/itinerary/plan";
import { getCurrentUser } from "@/lib/auth/user";
import { FREE, maxDays } from "@/modules/plans/limits";

export const metadata = { title: "Roteiro" };

const RADII = [2, 5, 10, 20, 30, 50, 100];

// Rota do dia no Google Maps (link público de direções, sem chave): saída e volta ao ponto de partida.
const mapsUrl = (start: { lat: number; lng: number }, stops: { lat: number; lng: number }[]) => {
  const at = (x: { lat: number; lng: number }) => `${x.lat.toFixed(5)},${x.lng.toFixed(5)}`;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: at(start), destination: at(start), waypoints: stops.map(at).join("|"), travelmode: "driving" })}`;
};

export default function Page({ searchParams }: PageProps<"/roteiro">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Montando o roteiro…</p>}>
        <Itinerary searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Campos ocultos que repetem o estado atual da URL num formulário GET (menos as chaves que o formulário troca).
function Keep({ query, except }: { query: URLSearchParams; except: (k: string, v: string) => boolean }) {
  return [...query].filter(([k, v]) => !except(k, v)).map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />);
}

async function Itinerary({ searchParams }: Pick<PageProps<"/roteiro">, "searchParams">) {
  const raw = await searchParams;
  const parsed = itineraryParams.safeParse(raw);
  if (!parsed.success) {
    return <p>Informe o ponto de partida. <Link href="/assistente" className="underline">Use o assistente</Link> ou <Link href="/explorar" className="underline">explore uma região</Link>.</p>;
  }
  const premium = !!(await getCurrentUser())?.premium;
  const limit = maxDays(premium);
  const asked = parsed.data.dias;
  const p = { ...parsed.data, dias: Math.min(asked, limit) };
  const { plan, options, totalOptions, categories, labels: label, hours, suggestion } = await buildItinerary(p);
  const query = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => [v].flat().filter((x): x is string => typeof x === "string").map((x) => [k, x])));
  const withPicks = (picks: string[], extra: Record<string, string | string[]> = {}) => {
    const q = new URLSearchParams([...query].filter(([k]) => k !== "p" && !(k in extra)));
    for (const x of picks) q.append("p", x);
    for (const [k, v] of Object.entries(extra)) for (const x of [v].flat()) q.append(k, x);
    return `/roteiro?${q}`;
  };
  const picks = p.p;
  const without = (slug: string) => withPicks(picks.filter((x) => x.split(":")[1] !== slug));
  const toggleCat = (id: string) => withPicks(picks, { cat: p.cat.includes(id) ? p.cat.filter((c) => c !== id) : [...p.cat, id] });
  const chosenCount = plan.days.reduce((n, d) => n + d.stops.length, 0);
  const dayOptions = Array.from({ length: p.dias }, (_, i) => i + 1);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Roteiro de {p.dias} dia(s) a partir de {p.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Escolha os lugares e o dia de cada um. Ordenamos as paradas pelo caminho mais curto, com saída às 09:00 e volta ao ponto de partida.
            Deslocamentos estimados pela distância (fator de estrada 1,4 a 35 km/h) e permanência média por tipo de atração.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {chosenCount > 0 && premium && <PrintButton />}
          {chosenCount > 0 && <SaveItinerary query={query.toString()} defaultName={`${p.dias} dia(s) em ${p.label}`} />}
          <ShareButton />
          <Form action="/roteiro" scroll={false} className="flex items-center gap-1 text-sm">
            <Keep query={query} except={(k) => k === "dias"} />
            <label htmlFor="dias">Dias</label>
            <select id="dias" name="dias" defaultValue={p.dias} className={field}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d} disabled={d > limit}>{d}{d > limit ? " (Premium)" : ""}</option>)}
            </select>
            <button className={btn}>Aplicar</button>
          </Form>
        </div>
      </header>

      {asked > limit && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          O plano grátis monta roteiros de até {FREE.itineraryDays} dias; mostramos os {FREE.itineraryDays} primeiros. <Link href="/premium" className="font-medium underline">Roteiros de até 7 dias no Premium</Link>.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {chosenCount === 0 && (
            <div className={`${card} flex flex-col gap-3`}>
              <h2 className="text-xl">Monte do seu jeito</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">Seu roteiro começa vazio. Adicione abaixo os lugares que quer conhecer, escolhendo o dia de cada um.</p>
              {suggestion.length > 0 && (premium
                ? <Link href={withPicks(suggestion)} scroll={false} className={`${btn} self-start`}>Preencher com uma sugestão automática</Link>
                : <p className="text-sm">Quer começar com uma sugestão pronta? <Link href="/premium" className="font-medium text-emerald-700 underline dark:text-emerald-400">Preenchimento automático no Premium</Link>.</p>)}
            </div>
          )}

          <ol className="flex flex-col gap-6">
            {plan.days.map((d) => (
              <li key={d.day} className={card}>
                <h2 className="text-2xl">Dia {d.day} {d.stops.length > 0 && <span className="text-sm font-normal text-zinc-500">· ~{d.totalKm.toLocaleString("pt-BR")} km · volta às {d.endsAt}</span>}</h2>
                {d.late && (
                  <p role="status" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Este dia termina às {d.endsAt}, depois das 18:00. Tire uma parada ou mova para outro dia.
                  </p>
                )}
                {d.stops.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-500">Nenhuma parada ainda. Escolha lugares na lista de opções.</p>
                ) : (
                  <ol className="mt-4 flex flex-col gap-4 border-l-2 border-emerald-700 pl-5">
                    {d.stops.map((s) => (
                      <li key={s.place.id} className="flex gap-3 text-sm">
                        <Thumb url={s.place.photo_url} size={64} />
                        <div className="min-w-0 flex-1">
                          <p className="text-zinc-500"><span className="font-semibold text-emerald-800 dark:text-emerald-300">{s.arrive}–{s.leave}</span> · {s.travelMin} min de deslocamento ({s.travelKm.toLocaleString("pt-BR")} km)</p>
                          <Link href={`/atracao/${s.place.slug}`} className="font-medium hover:underline">{s.place.name}</Link>{" "}
                          <span className="text-zinc-500">· {label.get(s.place.category)} · ~{s.visitMin} min</span>
                          {hours.get(s.place.id) && <p className="text-zinc-500">Horário informado: {openingHoursPtBr(hours.get(s.place.id)!)} (confirme)</p>}
                          {s.place.fee && <p className="text-zinc-500">Entrada {s.place.fee === "gratuito" ? "gratuita" : "paga"} (não verificado)</p>}
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs print:hidden">
                            {p.dias > 1 && (
                              <Form action="/roteiro" scroll={false} className="flex items-center gap-1">
                                <Keep query={query} except={(k, v) => k === "p" && v.endsWith(`:${s.place.slug}`)} />
                                <select name="p" aria-label={`Mover ${s.place.name} para outro dia`} defaultValue={`${d.day}:${s.place.slug}`} className="min-h-8 rounded-lg border border-zinc-300 bg-white px-1.5 dark:border-zinc-700 dark:bg-zinc-900">
                                  {dayOptions.map((n) => <option key={n} value={`${n}:${s.place.slug}`}>Dia {n}</option>)}
                                </select>
                                <button className="min-h-8 px-1 text-emerald-700 underline dark:text-emerald-400">mover</button>
                              </Form>
                            )}
                            <Link href={without(s.place.slug)} scroll={false} className="inline-flex min-h-8 items-center px-1 text-red-700 underline dark:text-red-400">remover</Link>
                          </div>
                        </div>
                      </li>
                    ))}
                    <li className="text-sm text-zinc-500">
                      Volta ao ponto de partida: {formatDistance(d.returnKm * 1000)}
                      {premium
                        ? <> · <a href={mapsUrl({ lat: p.lat, lng: p.lng }, d.stops.map((s) => s.place))} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline print:hidden dark:text-emerald-400">abrir a rota no Google Maps</a></>
                        : <> · <Link href="/premium" className="underline print:hidden">rota no Google Maps (Premium)</Link></>}
                    </li>
                  </ol>
                )}
              </li>
            ))}
          </ol>
          {chosenCount > 0 && <Link href={withPicks([])} scroll={false} className="self-start text-sm text-red-700 underline dark:text-red-400">Limpar roteiro</Link>}
        </div>
        <div className="h-[60vh] lg:sticky lg:top-20 print:hidden">
          <RouteMap start={{ lat: p.lat, lng: p.lng }} points={plan.days.flatMap((d) => d.stops.map((s) => ({ id: s.place.id, name: `Dia ${d.day} – ${s.place.name}`, lat: s.place.lat, lng: s.place.lng })))} />
        </div>
      </div>

      <section id="opcoes" className={`${card} flex flex-col gap-4 print:hidden`} aria-labelledby="opcoes-titulo">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="opcoes-titulo" className="text-2xl">Opções por perto</h2>
            <p className="text-sm text-zinc-500">
              {totalOptions} lugar(es) a até {p.r} km{totalOptions > MAX_OPTIONS && ` · mostrando os ${MAX_OPTIONS} mais conhecidos`}. Aumente o raio para ver mais ou diminua para ficar perto.
            </p>
          </div>
          <Form action="/roteiro" scroll={false} className="flex items-center gap-1 text-sm">
            <Keep query={query} except={(k) => k === "r"} />
            <label htmlFor="raio">Raio</label>
            <select id="raio" name="r" defaultValue={RADII.includes(p.r) ? p.r : undefined} className={field}>
              {!RADII.includes(p.r) && <option value={p.r}>{p.r} km</option>}
              {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
            </select>
            <button className={btn}>Aplicar</button>
          </Form>
        </div>

        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
            {categories.map((c) => {
              const on = p.cat.includes(c.id);
              return (
                <Link key={c.id} href={toggleCat(c.id)} scroll={false} aria-pressed={on}
                  className={`rounded-full border px-3 py-1 text-sm ${on ? "border-emerald-700 bg-emerald-700 text-white" : "border-zinc-300 hover:border-emerald-600 hover:text-emerald-800 dark:border-zinc-700 dark:hover:text-emerald-300"}`}>
                  {c.label}
                </Link>
              );
            })}
          </div>
        )}

        {totalOptions === 0 ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Nenhuma atração {p.cat.length ? "desse tipo " : ""}nesta área ainda. Aumente o raio ou <Link href={`/explorar?lat=${p.lat}&lng=${p.lng}&r=${p.r}&label=${encodeURIComponent(p.label)}`} className="underline">abra a região no Explorar</Link> para iniciar a coleta.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {options.slice(0, MAX_OPTIONS).map((o) => (
              <li key={o.id} className="flex min-w-0 gap-3 rounded-xl border border-zinc-200/80 p-3 text-sm dark:border-zinc-800">
                <Thumb url={o.photo_url} size={48} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link href={`/atracao/${o.slug}`} className="truncate font-medium hover:underline">{o.name}</Link>
                  <p className="text-zinc-500">{label.get(o.category_id)} · {formatDistance(o.distance_m ?? 0)} · ~{visitMinutes(o.category)} min</p>
                  <Form action="/roteiro" scroll={false} className="flex items-center gap-1">
                    <Keep query={query} except={() => false} />
                    {p.dias > 1 ? (
                      <select name="p" aria-label={`Dia para ${o.name}`} className="min-h-8 rounded-lg border border-zinc-300 bg-white px-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900">
                        {dayOptions.map((n) => <option key={n} value={`${n}:${o.slug}`}>Dia {n}</option>)}
                      </select>
                    ) : <input type="hidden" name="p" value={`1:${o.slug}`} />}
                    <button className={`${btnPrimary} min-h-8 px-3 py-1 text-xs`}>Adicionar</button>
                  </Form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
