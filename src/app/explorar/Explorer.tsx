"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDistance, MAX_RADIUS_KM, RADIUS_OPTIONS_KM, type LatLng } from "@/modules/geo/coords";
import type { MapPoint } from "@/components/MapView";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full min-h-80 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />,
});

export type NearbyItem = {
  id: string;
  name: string;
  typeLabel: string;
  city: string | null;
  state: string | null;
  lat: number;
  lng: number;
  distance_m: number;
};

type GeoResult = { label: string; lat: number; lng: number; kind: string };

type Props = {
  center: (LatLng & { label: string }) | null;
  radiusKm: number;
  accommodations: NearbyItem[];
  attractions: NearbyItem[];
  error?: string;
};

export function Explorer({ center, radiusKm, accommodations, attractions, error }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(center?.label ?? "");
  const [choices, setChoices] = useState<GeoResult[]>([]);
  const [message, setMessage] = useState<string | null>(error ?? null);
  const [searching, setSearching] = useState(false);
  const isCustom = !RADIUS_OPTIONS_KM.includes(radiusKm as (typeof RADIUS_OPTIONS_KM)[number]);
  const [custom, setCustom] = useState(isCustom);

  function go(point: LatLng & { label: string }, r = radiusKm) {
    setChoices([]);
    setMessage(null);
    const params = new URLSearchParams({ lat: point.lat.toFixed(5), lng: point.lng.toFixed(5), r: String(r), label: point.label });
    startTransition(() => router.push(`/explorar?${params}`, { scroll: false }));
  }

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
    if (!Number.isFinite(value) || value <= 0 || value > MAX_RADIUS_KM) return;
    if (center) go(center, value);
    else startTransition(() => router.replace(`/explorar?r=${value}`, { scroll: false }));
  }

  const points: MapPoint[] = [
    ...accommodations.map((a) => ({ ...a, kind: "accommodation" as const })),
    ...attractions.map((a) => ({ ...a, kind: "attraction" as const })),
  ];

  return (
    <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section aria-label="Busca e resultados" className="flex flex-col gap-4">
        <form onSubmit={search} className="flex flex-col gap-3">
          <label htmlFor="q" className="text-sm font-medium">Cidade, endereço, bairro ou coordenadas</label>
          <div className="flex gap-2">
            <input
              id="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex.: Gramado RS, ou -29.37, -50.87"
              minLength={2}
              maxLength={200}
              required
              className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button type="submit" disabled={searching} className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60">
              {searching ? "Buscando…" : "Buscar"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="raio" className="font-medium">Raio</label>
            <select
              id="raio"
              value={custom ? "custom" : radiusKm}
              onChange={(e) => {
                if (e.target.value === "custom") return setCustom(true);
                setCustom(false);
                changeRadius(Number(e.target.value));
              }}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
            >
              {RADIUS_OPTIONS_KM.map((r) => <option key={r} value={r}>{r} km</option>)}
              <option value="custom">Personalizado</option>
            </select>
            {custom && (
              <input
                type="number"
                aria-label="Raio personalizado em km"
                min={1}
                max={MAX_RADIUS_KM}
                defaultValue={radiusKm}
                onBlur={(e) => changeRadius(Number(e.target.value))}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), changeRadius(Number(e.currentTarget.value)))}
                className="w-24 rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
              />
            )}
            <span className="text-zinc-500">ou clique no mapa</span>
          </div>
        </form>

        {message && <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{message}</p>}

        {choices.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium">Qual destes?</p>
            <ul className="flex flex-col gap-1">
              {choices.map((c) => (
                <li key={`${c.lat},${c.lng}`}>
                  <button onClick={() => go(c)} className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                    {c.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {center && (
          <div aria-busy={pending} className={pending ? "opacity-60" : undefined}>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Até {radiusKm} km de <strong>{center.label}</strong>. Distâncias em linha reta.
            </p>
            <ResultSection title="Hospedagens" items={accommodations} center={center} />
            <ResultSection title="Atrações" items={attractions} center={center} />
          </div>
        )}

        <p className="text-xs text-zinc-500">
          Endereços: <a className="underline" href="https://nominatim.org/">Nominatim</a> / OpenStreetMap. Mapa: OpenFreeMap © OpenMapTiles © colaboradores do OpenStreetMap.
        </p>
      </section>

      <div className="h-[60vh] lg:sticky lg:top-4 lg:h-[calc(100vh-8rem)]">
        <MapView center={center} radiusKm={radiusKm} points={points} onPick={(p) => go({ ...p, label: "Ponto no mapa" })} />
      </div>
    </div>
  );
}

function ResultSection({ title, items, center }: { title: string; items: NearbyItem[]; center: LatLng }) {
  return (
    <section className="mt-4">
      <h2 className="font-semibold">{title} <span className="font-normal text-zinc-500">({items.length})</span></h2>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-zinc-500">Nenhum registro nesta área ainda. A coleta de dados chega na próxima fase.</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
          {items.map((item) => <ResultItem key={item.id} item={item} center={center} />)}
        </ul>
      )}
    </section>
  );
}

function ResultItem({ item, center }: { item: NearbyItem; center: LatLng }) {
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
    <li className="flex flex-col gap-0.5 py-2">
      <div className="flex justify-between gap-2">
        <span className="font-medium">{item.name}</span>
        <span className="shrink-0 text-sm text-zinc-600 dark:text-zinc-400">{formatDistance(item.distance_m)}</span>
      </div>
      <span className="text-sm text-zinc-500">{[item.typeLabel, item.city, item.state].filter(Boolean).join(" · ")}</span>
      {road ? (
        <span className="text-sm">{road}</span>
      ) : (
        <button onClick={loadRoad} disabled={loading} className="self-start text-sm text-emerald-700 underline disabled:opacity-60 dark:text-emerald-400">
          {loading ? "Calculando…" : "Ver distância por estrada"}
        </button>
      )}
    </li>
  );
}
