"use client";

import dynamic from "next/dynamic";
import Form from "next/form";
import Link, { useLinkStatus } from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, ViewTransition, type ReactNode } from "react";
import { formatDistance, MAX_RADIUS_KM, RADIUS_OPTIONS_KM, type LatLng } from "@/modules/geo/coords";
import { SORT_LABELS, SORTS } from "@/modules/accommodations/sort";
import { formatBRL } from "@/lib/format";
import { actionLink, btnPrimary, chip, field, notice } from "@/lib/ui";
import type { MapPoint } from "@/components/MapView";
import { showsKind, type MapLayer } from "@/modules/geo/map-kinds";
import type { ExploreParams } from "./page";
import { CollectionProgress } from "./CollectionProgress";
import { NoPhoto } from "@/components/NoPhoto";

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
  category_id?: string;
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
  collection?: { total: number; done: number; failing: number; oldestCollectedAt: string | null };
  facets?: Facet[];
  accessible?: number;
  // Bloco patrocinado (renderizado no servidor): fica fora da lista orgânica e não entra na ordenação.
  sponsored?: ReactNode;
  error?: string;
  initialQuery?: string;
  initialChoices?: GeoResult[];
};

const input = field;
// Filtro tocável: o checkbox continua visível dentro do rótulo (estado lido pelo leitor de tela); cantos xl porque alguns rótulos quebram linha.
const pick = "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white/70 px-3 py-1.5 text-sm text-zinc-700 has-checked:border-emerald-700 has-checked:bg-emerald-50 has-checked:text-emerald-900 max-sm:min-h-11 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:has-checked:border-emerald-600 dark:has-checked:bg-emerald-950 dark:has-checked:text-emerald-200";

export function Explorer({ params, options, center, accommodations, attractions, collection, facets = [], accessible = 0, sponsored, error, initialQuery, initialChoices = [] }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(initialQuery ?? (center?.label === "Ponto no mapa" ? "" : (center?.label ?? "")));
  const [choices, setChoices] = useState<GeoResult[]>(initialChoices);
  const [message, setMessage] = useState<string | null>(error ?? null);
  const [searching, setSearching] = useState(false);
  const radiusKm = params.r;
  const [custom, setCustom] = useState(!RADIUS_OPTIONS_KM.includes(radiusKm as (typeof RADIUS_OPTIONS_KM)[number]));

  // Mantém filtros, ordem e modo de exibição ao trocar o ponto ou o raio.
  // "Escolha o ponto no mapa" (celular): depois de abrir a aba Mapa, leva o mapa à vista e o foco a ele.
  const toMap = useRef(false);
  useEffect(() => {
    if (params.vista !== "mapa" || !toMap.current) return;
    toMap.current = false;
    const el = document.getElementById("mapa");
    el?.scrollIntoView({ block: "start" });
    el?.focus({ preventScroll: true });
  }, [params.vista]);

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
  ].filter((p) => showsKind(params.mapa, p.kind));
  const view = params.vista;

  // P4. Lista e mapa sem re-renderizar a lista: o mapa entrega em mapHighlight a função que acende um ponto,
  // e o ponto sob o mouse marca o item direto no DOM (data-hover), sem rolar a página.
  const mapHighlight = useRef<((id: string | null) => void) | null>(null);
  const hover = (id: string | null) => mapHighlight.current?.(id);
  function markItem(id: string | null) {
    document.querySelector("[data-hover]")?.removeAttribute("data-hover");
    if (id) document.querySelector(`[data-place="${CSS.escape(id)}"]`)?.setAttribute("data-hover", "");
  }
  const map = <MapView center={center} radiusKm={radiusKm} points={points} legend onPick={(p) => go({ ...p, label: "Ponto no mapa" })} onHover={markItem} highlight={mapHighlight} />;

  // Link (não botão): a escolha fica na URL e funciona sem JavaScript.
  function layerHref(layer?: MapLayer) {
    const next = new URLSearchParams(searchParams);
    if (layer) next.set("mapa", layer);
    else next.delete("mapa");
    next.delete("q");
    return `/explorar?${next}`;
  }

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
          <span className={`text-zinc-500 ${center ? "max-lg:hidden" : ""}`}>ou clique no mapa</span>
          {/* No celular o mapa fica na aba "Mapa" depois da primeira busca. */}
          {center && view !== "mapa" && (
            <button type="button" onClick={() => { toMap.current = true; navigate({ vista: "mapa" }); }} className={`${actionLink} min-h-11 lg:hidden`}>ou escolha o ponto no mapa</button>
          )}
        </div>
      </form>

      {message && <p role="alert" className={notice}>{message}</p>}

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
          <Filters params={params} options={options} facets={facets} accessible={accessible} />
          <div role="group" aria-label="Modo de exibição" className="flex w-full rounded-xl bg-zinc-100 p-1 text-sm sm:w-auto sm:self-start dark:bg-zinc-900">
            {(["lista", "cards", "mapa"] as const).map((v) => (
              <button key={v} type="button" onClick={() => navigate({ vista: v })} aria-pressed={view === v}
                className={`min-h-10 flex-1 rounded-lg px-4 font-medium max-sm:min-h-11 sm:flex-none ${view === v ? "bg-emerald-700 text-white shadow-sm" : "text-zinc-600 hover:text-foreground dark:text-zinc-400"}`}>
                {{ lista: "Lista", cards: "Cards", mapa: "Mapa" }[v]}
              </button>
            ))}
          </div>
          {/* Só onde há mapa à vista: aba Mapa ou tela larga. */}
          <nav aria-label="Mostrar no mapa" className={`${view === "mapa" ? "flex" : "hidden lg:flex"} w-full rounded-xl bg-zinc-100 p-1 text-sm sm:w-auto sm:self-start dark:bg-zinc-900`}>
            {([[undefined, "Ambos"], ["hospedagens", "Hospedagens"], ["atracoes", "Atrações"]] as const).map(([layer, label]) => (
              <Link key={label} href={layerHref(layer)} scroll={false} aria-current={params.mapa === layer ? "true" : undefined}
                className={`relative inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 font-medium sm:flex-none ${params.mapa === layer ? "bg-emerald-700 text-white shadow-sm" : "text-zinc-600 hover:text-foreground dark:text-zinc-400"}`}>
                {label}
                <PendingDot />
              </Link>
            ))}
          </nav>
          <ActiveFilters params={params} options={options} facets={facets} searchParams={searchParams} />
        </>
      )}

      {center && sponsored}

      {center && collection && collection.done < collection.total && (
        <CollectionProgress lat={center.lat} lng={center.lng} r={radiusKm} initial={collection} />
      )}

      {view === "mapa" && center ? (
        <div id="mapa" tabIndex={-1} aria-label="Mapa da região: clique para escolher o ponto" className="h-[70dvh] min-h-80 scroll-mt-24 overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 border border-zinc-200/80 shadow-sm dark:border-zinc-800">{map}</div>
      ) : (
        <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <section aria-label="Resultados" aria-busy={pending} className={`relative ${pending ? "opacity-60" : ""}`}>
            {/* P3. Barra fina enquanto a busca anda: posição absoluta (não empurra a lista) e uma só passada de 400 ms. */}
            {pending && (
              <div aria-hidden="true" className="absolute inset-x-0 -top-2 h-0.5 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
                <div className="h-full origin-left animate-barra bg-emerald-600" />
              </div>
            )}
            {center && (
              <>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Até {radiusKm} km de <strong>{center.label}</strong>. Distâncias em linha reta.
                  {collection?.oldestCollectedAt && <> Dados coletados desde {new Date(collection.oldestCollectedAt).toLocaleDateString("pt-BR")}.</>}
                </p>
                <ResultSection title="Hospedagens" items={accommodations} center={center} cards={view === "cards"} basePath="/hospedagem" onHover={hover} />
                <ResultSection title="Atrações" items={attractions} center={center} cards={view === "cards"} basePath="/atracao" onHover={hover} />
              </>
            )}
            <p className="mt-6 text-xs text-zinc-500">
              Hospedagens e endereços: OpenStreetMap (ODbL) via Overpass e <a className="underline" href="https://nominatim.org/">Nominatim</a>. Mapa: OpenFreeMap © OpenMapTiles © colaboradores do OpenStreetMap.
            </p>
          </section>
          <div className={`${center ? "hidden lg:block" : ""} h-[60vh] overflow-hidden rounded-2xl border border-zinc-200/80 shadow-sm lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)] dark:border-zinc-800`}>{map}</div>
        </div>
      )}
    </div>
  );
}

function Filters({ params, options, facets, accessible }: Pick<Props, "params" | "options"> & { facets: Facet[]; accessible: number }) {
  const active = (params.tipo?.length ?? 0) + (params.comod?.length ?? 0) + (params.nota ? 1 : 0) + (params.pmin || params.pmax ? 1 : 0) + (params.cat?.length ?? 0) + (params.gratis ? 1 : 0) + (params.acessivel ? 1 : 0);
  const keep = { lat: params.lat, lng: params.lng, r: params.r, label: params.label, vista: params.vista, mapa: params.mapa };
  return (
    <details className="rounded-2xl border border-zinc-200/80 bg-white/60 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/50" open={active > 0}>
      <summary className="-my-3 cursor-pointer py-3 text-sm font-semibold">Filtros e ordenação{active > 0 && ` (${active} ${active === 1 ? "ativo" : "ativos"})`}</summary>
      {/* key: os campos usam defaultChecked; ao remover um filtro pelos selos, o formulário recomeça com a URL nova. */}
      <Form key={JSON.stringify([params.tipo, params.comod, params.nota, params.pmin, params.pmax, params.cat, params.gratis, params.acessivel, params.ordem])}
        action="/explorar" scroll={false} className="mt-3 flex flex-col gap-4 text-sm">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v ?? "")} />)}
        <fieldset>
          <legend className="mb-2 font-medium">Tipo de hospedagem</legend>
          <div className="flex flex-wrap gap-2">
            {options.types.map((t) => (
              <label key={t.id} className={pick}>
                <input type="checkbox" name="tipo" value={t.id} defaultChecked={params.tipo?.includes(t.id)} /> {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-medium">Comodidades</legend>
          <div className="flex flex-wrap gap-2">
            {options.amenities.map((a) => (
              <label key={a.id} className={pick}>
                <input type="checkbox" name="comod" value={a.id} defaultChecked={params.comod?.includes(a.id)} /> {a.label}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Filtro ligado pela URL fica visível mesmo sem atrações na área, para poder ser desligado. */}
        {(facets.length > 0 || params.gratis || params.acessivel) && (
          <fieldset>
            <legend className="mb-2 font-medium">Atrações encontradas na área</legend>
            <div className="flex flex-wrap gap-2">
              {facets.map((f) => (
                <label key={f.id} className={pick}>
                  <input type="checkbox" name="cat" value={f.id} defaultChecked={params.cat?.includes(f.id)} /> {f.label} <span className="text-zinc-500">({f.count})</span>
                </label>
              ))}
              <label className={`${pick} font-medium`}>
                <input type="checkbox" name="gratis" value="1" defaultChecked={params.gratis} /> Só entrada gratuita
              </label>
              {/* Com o filtro ligado a caixa fica visível mesmo sem marcação, para poder desligar. */}
              {(accessible > 0 || params.acessivel) && (
                <label className={`${pick} font-medium`}>
                  <input type="checkbox" name="acessivel" value="1" defaultChecked={params.acessivel} aria-describedby="acessivel-nota" /> Acessível a cadeirantes <span className="font-normal text-zinc-500">({accessible})</span>
                </label>
              )}
            </div>
            {(accessible > 0 || params.acessivel) && (
              <p id="acessivel-nota" className="mt-2 text-xs text-zinc-500">Acessível a cadeirantes: segundo o OpenStreetMap; sem marcação não quer dizer inacessível.</p>
            )}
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
            <input type="number" inputMode="numeric" name="pmin" min={0} defaultValue={params.pmin ?? ""} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col gap-1">Diária máx. (R$)
            <input type="number" inputMode="numeric" name="pmax" min={0} defaultValue={params.pmax ?? ""} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col gap-1">Ordenar por
            <select name="ordem" defaultValue={params.ordem} className={input}>
              {SORTS.map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
            </select>
          </label>
          <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>Aplicar</button>
        </div>
        <p className="text-xs text-zinc-500">Filtros de preço e avaliação mostram só hospedagens com esse dado informado por uma fonte.</p>
      </Form>
    </details>
  );
}

const PAGE = 24;

function ResultSection({ title, items, center, cards, basePath, onHover }: { title: string; items: NearbyItem[]; center: LatLng; cards: boolean; basePath: string; onHover: (id: string | null) => void }) {
  // Centenas de resultados numa área grande: mostra aos poucos (o mapa sempre mostra todos).
  const [shown, setShown] = useState(PAGE);
  // P8. Índice do primeiro item novo ("Mostrar mais" ou troca de região). No primeiro carregamento nada anima (a foto pode ser o LCP).
  const [from, setFrom] = useState<number | null>(null);
  // Região ou filtro novo muda a lista: a assinatura (centro, tamanho e primeiro item) detecta os dois.
  const region = `${center.lat},${center.lng}|${items.length}|${items[0]?.id ?? ""}`;
  const [lastRegion, setLastRegion] = useState(region);
  if (region !== lastRegion) {
    setLastRegion(region);
    setFrom(0);
    setShown(PAGE); // região nova recomeça do início, sem herdar o "Mostrar mais" da anterior
  }
  return (
    <section className="mt-6">
      <h2 className="text-2xl">{title} <span className="font-sans text-base font-normal text-zinc-500">({items.length})</span></h2>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-zinc-500">Nada encontrado com estes critérios.</p>
      ) : (
        <ul className={cards ? "mt-4 grid gap-4 sm:grid-cols-2" : "mt-3 flex flex-col"}>
          {items.slice(0, shown).map((item, i) => <ResultItem key={item.id} item={item} center={center} card={cards} onHover={onHover} enter={from !== null && i >= from ? i - from : undefined} href={`${basePath}/${item.slug}${basePath === "/atracao" ? `?de=${center.lat.toFixed(5)},${center.lng.toFixed(5)}` : ""}`} />)}
        </ul>
      )}
      {items.length > shown && (
        <button onClick={() => { setFrom(shown); setShown((n) => n + PAGE * 2); }} className={`${actionLink} mt-3 min-h-11 text-sm`}>
          Mostrar mais {Math.min(PAGE * 2, items.length - shown)} de {items.length - shown} restantes
        </button>
      )}
    </section>
  );
}

function ResultItem({ item, center, card, href, onHover, enter }: { item: NearbyItem; center: LatLng; card: boolean; href: string; onHover: (id: string | null) => void; enter?: number }) {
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
    <li data-place={item.id}
      // P4. Só mouse e teclado: no toque não há hover e o gesto é da rolagem.
      onPointerEnter={(e) => e.pointerType === "mouse" && onHover(item.id)}
      onPointerLeave={(e) => e.pointerType === "mouse" && onHover(null)}
      onFocus={() => onHover(item.id)} onBlur={() => onHover(null)}
      // P8. Cascata curta só para itens novos: 40 ms entre eles, no máximo 200 ms de atraso.
      style={enter === undefined ? undefined : ({ "--i": Math.min(enter, 5) } as React.CSSProperties)}
      className={`${enter === undefined ? "" : "animate-entra [animation-delay:calc(var(--i)*40ms)] "}${card
      ? "group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm hover:-translate-y-0.5 hover:border-emerald-300/70 hover:shadow-lg data-hover:border-emerald-300/70 data-hover:bg-emerald-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-emerald-800 dark:data-hover:bg-emerald-950/60"
      : "group flex gap-4 rounded-xl px-2 py-3 hover:bg-white data-hover:bg-emerald-50 dark:hover:bg-zinc-900 dark:data-hover:bg-emerald-950/60"}`}>
      {card && (item.photo_url ? (
        // Foto livre do Wikimedia Commons; autor e licença na página do lugar.
        // P1. Mesmo nome da foto da página do lugar (PlaceMedia.tsx): a foto "vira" a da página.
        <ViewTransition name={`foto-${item.id}`} share="morph" default="none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="mb-3 overflow-hidden rounded-xl"><img src={item.photo_url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /></div>
        </ViewTransition>
      ) : (
        <div className="mb-3"><NoPhoto kind={href.startsWith("/hospedagem") ? "hospedagem" : "atracao"} category={item.category_id} label={item.typeLabel} /></div>
      ))}
      {!card && item.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <div className="flex justify-between gap-2">
        <Link href={href} className="font-semibold leading-snug hover:text-emerald-700 dark:hover:text-emerald-400">{item.name}</Link>
        <span className="shrink-0 text-right text-sm text-zinc-600 dark:text-zinc-400">{formatDistance(item.distance_m)} <span className="block text-xs text-zinc-500 min-[400px]:inline">linha reta</span></span>
      </div>
      <span className="text-sm text-zinc-500">
        {[item.typeLabel, item.city, item.state].filter(Boolean).join(" · ")}
        {item.moderation === "pendente" && <span className={`ml-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200`}>Em análise</span>}
      </span>
      {item.min_price != null && <span className="text-sm">a partir de <strong className="text-amber-700 dark:text-amber-400">{formatBRL(item.min_price)}</strong> por diária</span>}
      {item.fee && <span className="text-sm">Entrada {item.fee === "gratuito" ? "gratuita" : "paga"} <span className="text-zinc-500">(não verificado)</span></span>}
      {road ? (
        <span className="text-sm text-zinc-700 dark:text-zinc-300">{road}</span>
      ) : (
        <button onClick={loadRoad} disabled={loading} className={`${actionLink} -my-1.5 inline-flex min-h-11 items-center self-start text-sm disabled:opacity-60`}>
          {loading ? "Calculando…" : "Ver distância por estrada"}
        </button>
      )}
      </div>
    </li>
  );
}

// P3. Ponto no link de camada enquanto a navegação dele está pendente (posição absoluta: não muda a largura do link).
function PendingDot() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-current transition-opacity ${pending ? "opacity-100" : "opacity-0"}`} />;
}

// P5. Filtros ativos como selos removíveis: cada um é um link para a URL sem aquele valor (funciona sem JS).
type Drop = [string, string?][];
function ActiveFilters({ params, options, facets, searchParams }: Pick<Props, "params" | "options"> & { facets: Facet[]; searchParams: URLSearchParams }) {
  const name = (list: Option[], id: string) => list.find((o) => o.id === id)?.label ?? id;
  const chips: { text: string; drop: Drop }[] = [
    ...(params.tipo ?? []).map((id) => ({ text: name(options.types, id), drop: [["tipo", id]] as Drop })),
    ...(params.comod ?? []).map((id) => ({ text: name(options.amenities, id), drop: [["comod", id]] as Drop })),
    ...(params.cat ?? []).map((id) => ({ text: name(facets, id), drop: [["cat", id]] as Drop })),
  ];
  if (params.nota) chips.push({ text: `Nota ${params.nota.toLocaleString("pt-BR")}+`, drop: [["nota"]] });
  if (params.pmin || params.pmax) {
    const { pmin, pmax } = params;
    const text = pmin && pmax ? `${formatBRL(pmin)} a ${formatBRL(pmax)}` : pmax ? `Até ${formatBRL(pmax)}` : `A partir de ${formatBRL(pmin ?? 0)}`;
    chips.push({ text, drop: [["pmin"], ["pmax"]] });
  }
  if (params.gratis) chips.push({ text: "Entrada gratuita", drop: [["gratis"]] });
  if (params.acessivel) chips.push({ text: "Acessível a cadeirantes", drop: [["acessivel"]] });
  if (!chips.length) return null;

  function href(drop: Drop) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of drop) next.delete(k, v);
    next.delete("q");
    return `/explorar?${next}`;
  }
  const all: Drop = ["tipo", "comod", "cat", "nota", "pmin", "pmax", "gratis", "acessivel"].map((k) => [k]);

  return (
    <ul aria-label="Filtros ativos" className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={c.text}>
          <Link href={href(c.drop)} scroll={false} aria-label={`Remover filtro ${c.text}`}
            className={`${chip} max-sm:min-h-11 hover:border-emerald-300 hover:text-emerald-800 dark:hover:border-emerald-700 dark:hover:text-emerald-300`}>
            {c.text} <span aria-hidden="true" className="text-base leading-none">×</span>
          </Link>
        </li>
      ))}
      <li><Link href={href(all)} scroll={false} className={`${actionLink} inline-flex min-h-11 items-center px-1 text-sm`}>Limpar todos</Link></li>
    </ul>
  );
}
