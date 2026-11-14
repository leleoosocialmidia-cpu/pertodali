import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { geocode } from "@/modules/geo/geocode";
import { parseCoordinates } from "@/modules/geo/coords";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_RADIUS_KM, MAX_RADIUS_KM } from "@/modules/geo/coords";
import { areaMedia, collectRegion, collectionStatus } from "@/modules/collection/collect";
import { sortAccommodations, sortAttractions, SORTS, VIEWS } from "@/modules/accommodations/sort";
import { Sponsored } from "@/components/Sponsored";
import { mapLayer } from "@/modules/geo/map-kinds";
import { Explorer, type NearbyItem } from "./Explorer";
import { ResultsSkeleton } from "./ResultsSkeleton";

export const metadata = { title: "Explorar" };
// A coleta da região roda em after() depois da resposta e pode levar minutos.
export const maxDuration = 300;

const list = z.preprocess((v) => (v === undefined ? undefined : [v].flat()), z.array(z.string().regex(/^[a-z_]{1,40}$/)).max(20).optional());
const optNumber = z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().nonnegative().max(1_000_000).optional());

const paramsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  r: z.coerce.number().positive().max(MAX_RADIUS_KM).catch(DEFAULT_RADIUS_KM).default(DEFAULT_RADIUS_KM),
  label: z.string().max(300).catch("Ponto selecionado").default("Ponto selecionado"),
  tipo: list,
  comod: list,
  nota: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0).max(5).optional()),
  pmin: optNumber,
  pmax: optNumber,
  cat: list,
  gratis: z.preprocess((v) => v === "1", z.boolean()).optional(),
  acessivel: z.preprocess((v) => v === "1", z.boolean()).optional(),
  ordem: z.enum(SORTS).catch("distancia").default("distancia"),
  vista: z.enum(VIEWS).catch("lista").default("lista"),
  mapa: mapLayer,
});

export type ExploreParams = z.infer<typeof paramsSchema>;

export default function Page({ searchParams }: PageProps<"/explorar">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Explorar a região</h1>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/explorar">, "searchParams">) {
  const raw = await searchParams;
  const parsed = paramsSchema.safeParse(raw);
  const p = parsed.success ? parsed.data : paramsSchema.parse({});

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (userId && raw.r === undefined) {
    // Raio padrão das preferências do usuário, quando a busca não define um.
    const { data: profile } = await supabase.from("profiles").select("preferences").eq("id", userId).single();
    const raio = Number((profile?.preferences as { raio?: number } | null)?.raio);
    if (raio > 0 && raio <= MAX_RADIUS_KM) p.r = raio;
  }
  const [types, cats, amenities] = await Promise.all([
    supabase.from("accommodation_types").select("id, label").order("label"),
    supabase.from("attraction_categories").select("id, label"),
    supabase.from("amenities").select("id, label").order("label"),
  ]);
  const options = { types: types.data ?? [], amenities: amenities.data ?? [] };

  if (p.lat === undefined || p.lng === undefined) {
    // Busca vinda da home (?q=...): geocodifica aqui; um resultado só leva direto ao ponto.
    const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 200) : "";
    let choices: Awaited<ReturnType<typeof geocode>> = [];
    let qError: string | undefined;
    if (q.length >= 2) {
      if (!rateLimit(`geo:${clientIp(await headers())}`, 20, 60_000)) qError = "Muitas buscas seguidas. Aguarde um minuto.";
      else {
        const point = parseCoordinates(q);
        if (point) redirect(`/explorar?lat=${point.lat}&lng=${point.lng}&r=${p.r}&label=${encodeURIComponent(`Coordenadas ${point.lat}, ${point.lng}`)}`);
        const found = await geocode(q).catch(() => null);
        choices = found ?? [];
        if (!found) qError = "Serviço de endereços indisponível no momento. Tente coordenadas ou clique no mapa.";
        else if (choices.length === 1) redirect(`/explorar?lat=${choices[0].lat.toFixed(5)}&lng=${choices[0].lng.toFixed(5)}&r=${p.r}&label=${encodeURIComponent(choices[0].label)}`);
        else if (!choices.length) qError = "Nenhum lugar encontrado. Tente o nome da cidade e o estado.";
      }
    }
    return <Explorer params={p} options={options} center={null} accommodations={[]} attractions={[]} initialQuery={q || undefined} initialChoices={choices} error={parsed.success ? qError : "Endereço da busca inválido."} />;
  }

  const center = { lat: p.lat, lng: p.lng };
  if (userId) {
    // Histórico só com os parâmetros da busca (o banco mantém as 100 mais recentes).
    const query = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => [v].flat().filter((x): x is string => typeof x === "string").map((x) => [k, x])));
    await supabase.from("searches").insert({ label: `${p.label} · ${p.r} km`, query: query.toString().slice(0, 2000) });
  }
  const [acc, att, status, attStatus] = await Promise.all([
    supabase.rpc("accommodations_nearby", {
      p_lat: p.lat, p_lng: p.lng, p_radius_km: p.r,
      p_types: p.tipo ?? null, p_amenities: p.comod ?? null, p_min_rating: p.nota ?? null,
      p_min_price: p.pmin ?? null, p_max_price: p.pmax ?? null,
    }),
    supabase.rpc("attractions_nearby", { p_lat: p.lat, p_lng: p.lng, p_radius_km: p.r }),
    collectionStatus(center, p.r, "accommodation"),
    collectionStatus(center, p.r, "attraction"),
  ]);

  // Coleta a região depois de responder: a próxima visita já mostra os dados novos.
  if (status.done < status.total || attStatus.done < attStatus.total) {
    after(async () => {
      for (const kind of ["accommodation", "attraction"] as const) {
        await collectRegion(center, p.r, kind).catch((e) => console.error(`coleta ${kind} falhou`, e));
      }
    });
  }

  // Uma busca de fotos por vez em cada servidor (a Wikimedia pede no máximo 1 pedido por segundo).
  if (rateLimit("midia-area", 1, 60_000)) after(() => areaMedia(center, p.r).catch((e) => console.error("fotos da região", e)));

  const typeLabel = new Map(options.types.map((t) => [t.id, t.label]));
  const catLabel = new Map((cats.data ?? []).map((c) => [c.id, c.label]));
  const failed = acc.error || att.error;
  if (failed) console.error("busca por raio falhou", failed);

  const accommodations: NearbyItem[] = sortAccommodations(
    (acc.data ?? []).map((a: Row & { type_id: string }) => ({ ...a, typeLabel: typeLabel.get(a.type_id) ?? "" })),
    p.ordem,
  );
  const allAttractions: AttractionRow[] = (att.data ?? []).map((a: Omit<AttractionRow, "typeLabel">) => ({ ...a, typeLabel: catLabel.get(a.category_id) ?? "" }));
  // Categorias dinâmicas: só as que existem na área, com contagem, para refinar a busca.
  const facets = [...Map.groupBy(allAttractions, (a) => a.category_id)]
    .map(([id, items]) => ({ id, label: catLabel.get(id) ?? id, count: items.length }))
    .sort((a, b) => b.count - a.count);
  // Categoria ligada pela URL sem atrações na área continua na lista (com 0) para poder ser desligada.
  for (const id of p.cat ?? []) if (!facets.some((f) => f.id === id)) facets.push({ id, label: catLabel.get(id) ?? id, count: 0 });
  // Só "yes" do OSM: "limited" fica para a página da atração.
  const accessible = allAttractions.filter((a) => a.wheelchair === "yes").length;
  const attractions: NearbyItem[] = sortAttractions(
    allAttractions.filter((a) => (!p.cat || p.cat.includes(a.category_id)) && (!p.gratis || a.fee === "gratuito") && (!p.acessivel || a.wheelchair === "yes")),
    p.ordem,
  );

  return (
    <Explorer
      // Patrocinado vai num bloco próprio, abaixo da busca e dos filtros; não entra nas listas nem na ordenação.
      sponsored={<Suspense fallback={null}><Sponsored lat={p.lat} lng={p.lng} radiusKm={p.r} /></Suspense>}
      params={p}
      options={options}
      center={{ ...center, label: p.label }}
      accommodations={accommodations}
      attractions={attractions}
      collection={{ total: status.total + attStatus.total, done: status.done + attStatus.done, failing: status.failing + attStatus.failing, oldestCollectedAt: status.oldestCollectedAt }}
      facets={facets}
      accessible={accessible}
      error={failed ? "Não foi possível carregar os resultados. Tente novamente." : undefined}
    />
  );
}

type Row = Omit<NearbyItem, "typeLabel">;
type AttractionRow = NearbyItem & { category_id: string; has_wiki: boolean; discovered_at: string; wheelchair: string | null };
