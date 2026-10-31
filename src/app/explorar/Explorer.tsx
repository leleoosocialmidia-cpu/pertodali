"use client";

import dynamic from "next/dynamic";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDistance, MAX_RADIUS_KM, RADIUS_OPTIONS_KM, type LatLng } from "@/modules/geo/coords";
import { SORT_LABELS, SORTS } from "@/modules/accommodations/sort";
import { formatBRL } from "@/lib/format";
import { btnPrimary, field } from "@/lib/ui";
import type { MapPoint } from "@/components/MapView";
import type { ExploreParams } from "./page";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full min-h-80 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />,
});

export type NearbyItem = {
  id: string;
  slug: string;
  name: string;
  typeLabel: string;
  city: string | null;
  state: string | null;
  lat: number;
  lng: number;
  distance_m: number;
  min_price?: number | null;
  moderation?: string;
  fee?: string | null;
  photo_url?: string | null;
};

type Facet = { id: string; label: string; count: number };

type Option = { id: string; label: string };
type GeoResult = { label: string; lat: number; lng: number; kind: string };

type Props = {
  params: ExploreParams;
  options: { types: Option[]; amenities: Option[] };
  center: (LatLng & { label: string }) | null;
  accommodations: NearbyItem[];
  attractions: NearbyItem[];
  collection?: { total: number; done: number; oldestCollectedAt: string | null };
  facets?: Facet[];
  error?: string;
  initialQuery?: string;
  initialChoices?: GeoResult[];
};

const input = field;

export function Explorer({ params, options, center, accommodations, attractions, collection, facets = [], error, initialQuery, initialChoices = [] }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(initialQuery ?? (center?.label === "Ponto no mapa" ? "" : (center?.label ?? "")));
  const [choices, setChoices] = useState<GeoResult[]>(initialChoices);
  const [message, setMessage] = useState<string | null>(error ?? null);
  const [searching, setSearching] = useState(false);
  const radiusKm = params.r;
  const [custom, setCustom] = useState(!RADIUS_OPTIONS_KM.includes(radiusKm as (typeof RADIUS_OPTIONS_KM)[number]));

  // Mantém filtros, ordem e modo de exibição ao trocar o ponto ou o raio.
  function navigate(changes: Record<string, string>) {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(changes)) next.set(k, v);
    next.delete("q"); // busca da home já resolvida
    setChoices([]);
    setMessage(null);
    startTransition(() => router.push(`/explorar?${next}`, { scroll: false }));
  }

  const go = (point: LatLng & { label: string }) =>
    navigate({ lat: point.lat.toFixed(5), lng: point.lng.toFixed(5), label: point.label, r: String(radiusKm) });

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(query)}`);
      const body = await res.json();
      if (!res.ok) return setMessage(body.error);
      if (body.results.length === 0) return setMessage("Nenhum lugar encontrado. Tente o nome da cidade e o estado.");
      if (body.results.length === 1) return go(body.results[0]);
      setChoices(body.results);
    } catch {
      setMessage("Falha de conexão. Tente novamente.");
    } finally {
      setSearching(false);
    }
  }

  function changeRadius(value: number) {
    if (Number.isFinite(value) && value > 0 && value <= MAX_RADIUS_KM) navigate({ r: String(value) });
  }

  const points: MapPoint[] = [
    ...accommodations.map((a) => ({ ...a, kind: "accommodation" as const })),
    ...attractions.map((a) => ({ ...a, kind: "attraction" as const })),
  ];
  const view = params.vista;
  const map = <MapView center={center} radiusKm={radiusKm} points={points} onPick={(p) => go({ ...p, label: "Ponto no mapa" })} />;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <form onSubmit={search} className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-[0_8px_30px_-16px_rgb(28_26_23/0.2)] backdrop-blur sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <label htmlFor="q" className="text-sm font-medium">Cidade, endereço, bairro ou coordenadas</label>
        <div className="flex max-w-2xl gap-2">
          <input id="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex.: Gramado RS, ou -29.37, -50.87"
            minLength={2} maxLength={200} required className={`${input} min-w-0 flex-1 px-3 py-2`} />
          <button type="submit" disabled={searching} className={`${btnPrimary} px-5`}>
            {searching ? "Buscando…" : "Buscar"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="raio" className="font-medium">Raio</label>
          <select id="raio" value={custom ? "custom" : radiusKm} className={input}
            onChange={(e) => {
              if (e.target.value === "custom") return setCustom(true);
              setCustom(false);
              changeRadius(Number(e.target.value));
            }}>
            {RADIUS_OPTIONS_KM.map((r) => <option key={r} value={r}>{r} km</option>)}
            <option value="custom">Personalizado</option>
          </select>
          {custom && (
            <input type="number" aria-label="Raio personalizado em km" min={1} max={MAX_RADIUS_KM} defaultValue={radiusKm} className={`${input} w-24`}
              onBlur={(e) => changeRadius(Number(e.target.value))}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), changeRadius(Number(e.currentTarget.value)))} />
          )}
          <span className="text-zinc-500">ou clique no mapa</span>
        </div>
      </form>

      {message && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{message}</p>}

      {choices.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">Qual destes?</p>
          <ul className="flex max-w-2xl flex-col gap-1">
            {choices.map((c) => (
              <li key={`${c.lat},${c.lng}`}>
                <button onClick={() => go(c)} className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">{c.label}</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {center && (
        <>
          <Filters params={params} options={options} facets={facets} />
          <nav aria-label="Modo de exibição" className="flex self-start rounded-xl bg-zinc-100 p-1 text-sm dark:bg-zinc-900">
            {(["lista", "cards", "mapa"] as const).map((v) => (
              <button key={v} onClick={() => navigate({ vista: v })} aria-pressed={view === v}
                className={`rounded-lg px-4 py-1.5 font-medium ${view === v ? "bg-emerald-700 text-white shadow-sm" : "text-zinc-600 hover:text-foreground dark:text-zinc-400"}`}>
                {{ lista: "Lista", cards: "Cards", mapa: "Mapa" }[v]}
              </button>
            ))}
          </nav>
        </>
      )}

      {center && collection && collection.done < collection.total && (
        <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          Coletando dados desta região ({collection.done} de {collection.total} áreas prontas). Atualize a página em instantes para ver mais resultados.
        </p>
      )}

      {view === "mapa" && center ? (
        <div className="h-[70vh] overflow-hidden rounded-2xl border border-zinc-200/80 shadow-sm dark:border-zinc-800">{map}</div>
      ) : (
        <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <section aria-label="Resultados" aria-busy={pending} className={pending ? "opacity-60" : undefined}>
            {center && (
              <>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Até {radiusKm} km de <strong>{center.label}</strong>. Distâncias em linha reta.
                  {collection?.oldestCollectedAt && <> Dados coletados desde {new Date(collection.oldestCollectedAt).toLocaleDateString("pt-BR")}.</>}
                </p>
                <ResultSection title="Hospedagens" items={accommodations} center={center} cards={view === "cards"} basePath="/hospedagem" />
                <ResultSection title="Atrações" items={attractions} center={center} cards={view === "cards"} basePath="/atracao" />
              </>
            )}
            <p className="mt-6 text-xs text-zinc-500">
              Hospedagens e endereços: OpenStreetMap (ODbL) via Overpass e <a className="underline" href="https://nominatim.org/">Nominatim</a>. Mapa: OpenFreeMap © OpenMapTiles © colaboradores do OpenStreetMap.
            </p>
          </section>
          <div className="h-[60vh] overflow-hidden rounded-2xl border border-zinc-200/80 shadow-sm lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)] dark:border-zinc-800">{map}</div>
        </div>
      )}
    </div>
  );
}

function Filters({ params, options, facets }: Pick<Props, "params" | "options"> & { facets: Facet[] }) {
  const active = (params.tipo?.length ?? 0) + (params.comod?.length ?? 0) + (params.nota ? 1 : 0) + (params.pmin || params.pmax ? 1 : 0) + (params.cat?.length ?? 0) + (params.gratis ? 1 : 0);
  const keep = { lat: params.lat, lng: params.lng, r: params.r, label: params.label, vista: params.vista };
  return (
    <details className="rounded-2xl border border-zinc-200/80 bg-white/60 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/50" open={active > 0}>
      <summary className="cursor-pointer text-sm font-semibold">Filtros e ordenação{active > 0 && ` (${active} ativos)`}</summary>
      <Form action="/explorar" scroll={false} className="mt-3 flex flex-col gap-4 text-sm">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v ?? "")} />)}
        <fieldset>
          <legend className="mb-1 font-medium">Tipo de hospedagem</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {options.types.map((t) => (
              <label key={t.id} className="flex items-center gap-1.5">
                <input type="checkbox" name="tipo" value={t.id} defaultChecked={params.tipo?.includes(t.id)} /> {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 font-medium">Comodidades</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {options.amenities.map((a) => (
              <label key={a.id} className="flex items-center gap-1.5">
                <input type="checkbox" name="comod" value={a.id} defaultChecked={params.comod?.includes(a.id)} /> {a.label}
              </label>
            ))}
          </div>
        </fieldset>
        {facets.length > 0 && (
          <fieldset>
            <legend className="mb-1 font-medium">Atrações encontradas na área</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {facets.map((f) => (
                <label key={f.id} className="flex items-center gap-1.5">
                  <input type="checkbox" name="cat" value={f.id} defaultChecked={params.cat?.includes(f.id)} /> {f.label} <span className="text-zinc-500">({f.count})</span>
                </label>
              ))}
              <label className="flex items-center gap-1.5 font-medium">
                <input type="checkbox" name="gratis" value="1" defaultChecked={params.gratis} /> Só entrada gratuita
              </label>
            </div>
          </fieldset>
        )}
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">Avaliação mínima
            <select name="nota" defaultValue={params.nota ?? ""} className={input}>
              <option value="">Qualquer</option>
              {[3, 3.5, 4, 4.5].map((n) => <option key={n} value={n}>{n.toLocaleString("pt-BR")}+</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">Diária mín. (R$)
            <input type="number" name="pmin" min={0} defaultValue={params.pmin ?? ""} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col gap-1">Diária máx. (R$)
            <input type="number" name="pmax" min={0} defaultValue={params.pmax ?? ""} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col gap-1">Ordenar por
            <select name="ordem" defaultValue={params.ordem} className={input}>
              {SORTS.map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
            </select>
          </label>
          <button type="submit" className={btnPrimary}>Aplicar</button>
        </div>
        <p className="text-xs text-zinc-500">Filtros de preço e avaliação mostram só hospedagens com esse dado informado por uma fonte.</p>
      </Form>
    </details>
  );
}

const PAGE = 24;

function ResultSection({ title, items, center, cards, basePath }: { title: string; items: NearbyItem[]; center: LatLng; cards: boolean; basePath: string }) {
  // Centenas de resultados numa área grande: mostra aos poucos (o mapa sempre mostra todos).
  const [shown, setShown] = useState(PAGE);
  return (
    <section className="mt-6">
      <h2 className="text-2xl">{title} <span className="font-sans text-base font-normal text-zinc-500">({items.length})</span></h2>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-zinc-500">Nada encontrado com estes critérios.</p>
      ) : (
        <ul className={cards ? "mt-4 grid gap-4 sm:grid-cols-2" : "mt-3 flex flex-col"}>
          {items.slice(0, shown).map((item) => <ResultItem key={item.id} item={item} center={center} card={cards} href={`${basePath}/${item.slug}${basePath === "/atracao" ? `?de=${center.lat.toFixed(5)},${center.lng.toFixed(5)}` : ""}`} />)}
        </ul>
      )}
      {items.length > shown && (
        <button onClick={() => setShown((n) => n + PAGE * 2)} className="mt-3 text-sm font-medium text-emerald-700 underline dark:text-emerald-400">
          Mostrar mais {Math.min(PAGE * 2, items.length - shown)} de {items.length - shown} restantes
        </button>
      )}
    </section>
  );
}

function ResultItem({ item, center, card, href }: { item: NearbyItem; center: LatLng; card: boolean; href: string }) {
  const [road, setRoad] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadRoad() {
    setLoading(true);
    try {
      const res = await fetch(`/api/geo/road?from=${center.lat},${center.lng}&to=${item.lat},${item.lng}`);
      const body = await res.json();
      setRoad(res.ok ? `${formatDistance(body.meters)} por estrada · ~${Math.round(body.seconds / 60)} min de carro` : body.error);
    } catch {
      setRoad("Falha de conexão.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className={card
      ? "group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm hover:-translate-y-0.5 hover:border-emerald-300/70 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-emerald-800"
      : "group flex gap-4 rounded-xl px-2 py-3 hover:bg-white dark:hover:bg-zinc-900"}>
      {card && (item.photo_url ? (
        // Foto livre do Wikimedia Commons; autor e licença na página do lugar.
        // eslint-disable-next-line @next/next/no-img-element
        <div className="mb-3 overflow-hidden rounded-xl"><img src={item.photo_url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /></div>
      ) : (
        <div className="mb-3 flex h-16 w-full items-center justify-center rounded-xl bg-[linear-gradient(135deg,var(--color-emerald-50),var(--color-zinc-100))] text-xs text-zinc-500 dark:bg-[linear-gradient(135deg,var(--color-emerald-950),var(--color-zinc-900))]">Sem foto livre disponível</div>
      ))}
      {!card && item.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <div className="flex justify-between gap-2">
        <Link href={href} className="font-semibold leading-snug hover:text-emerald-700 dark:hover:text-emerald-400">{item.name}</Link>
        <span className="shrink-0 text-sm text-zinc-600 dark:text-zinc-400">{formatDistance(item.distance_m)}</span>
      </div>
      <span className="text-sm text-zinc-500">
        {[item.typeLabel, item.city, item.state].filter(Boolean).join(" · ")}
        {item.moderation === "pendente" && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">Em análise</span>}
      </span>
      {item.min_price != null && <span className="text-sm">a partir de <strong className="text-amber-700 dark:text-amber-400">{formatBRL(item.min_price)}</strong> por diária</span>}
      {item.fee && <span className="text-sm">Entrada {item.fee === "gratuito" ? "gratuita" : "paga"} <span className="text-zinc-500">(não verificado)</span></span>}
      {road ? (
        <span className="text-sm">{road}</span>
      ) : (
        <button onClick={loadRoad} disabled={loading} className="self-start text-sm text-emerald-700 underline disabled:opacity-60 dark:text-emerald-400">
          {loading ? "Calculando…" : "Ver distância por estrada"}
        </button>
      )}
      </div>
    </li>
  );
}
