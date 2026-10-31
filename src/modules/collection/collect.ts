import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { osmAccommodations } from "@/integrations/osm/overpass";
import { osmAttractions } from "@/integrations/osm/attractions";
import type { BBox } from "@/integrations/types";
import { ingestAccommodations } from "@/modules/accommodations/ingest";
import { ingestAttractions } from "@/modules/attractions/ingest";
import { enrichPlaces } from "@/modules/media/enrich";
import { discoverMedia, type Near } from "@/modules/media/discover";
import { photosFromHints } from "@/modules/media/hints";
import type { LatLng } from "@/modules/geo/coords";
import { cellBBox, cellsForCircle } from "./cells";

export type Kind = "accommodation" | "attraction";
const STALE_AFTER = "30 days";

type Runner = { id: string; enabled(): boolean; run(db: SupabaseClient, bbox: BBox): Promise<{ records: number } & Record<string, number>> };

// Cada fonte é independente: uma falha não interrompe as outras.
const RUNNERS: Record<Kind, Runner[]> = {
  accommodation: [
    { id: osmAccommodations.id, enabled: osmAccommodations.enabled, async run(db, bbox) {
      const records = await osmAccommodations.fetchAccommodations(bbox);
      return { records: records.length, ...(await ingestAccommodations(db, records)) };
    } },
  ],
  attraction: [
    { id: osmAttractions.id, enabled: osmAttractions.enabled, async run(db, bbox) {
      const records = await osmAttractions.fetchAttractions(bbox);
      return { records: records.length, ...(await ingestAttractions(db, records)) };
    } },
  ],
};

export type CollectResult = { cell: string; kind: Kind; source: string; ok: boolean; records?: number; error?: string };

async function log<T>(db: SupabaseClient, integrationId: string, area: Record<string, unknown>, fn: () => Promise<T & Record<string, unknown>>) {
  const { data: entry } = await db.from("collection_logs").insert({ integration_id: integrationId, status: "running", area }).select("id").single();
  try {
    const result = await fn();
    await db.from("collection_logs").update({ status: "ok", records: Number(result.records ?? 0), finished_at: new Date().toISOString(), area: { ...area, ...result } }).eq("id", entry?.id);
    return result;
  } catch (e) {
    const message = e instanceof Error ? e.message : JSON.stringify(e);
    await db.from("collection_logs").update({ status: "error", error: message, finished_at: new Date().toISOString() }).eq("id", entry?.id);
    throw e;
  }
}

// Coleta as células ainda não coletadas (ou vencidas) ao redor do ponto.
export function collectRegion(center: LatLng, radiusKm: number, kind: Kind, maxCells = 4): Promise<CollectResult[]> {
  return collectCells(cellsForCircle(center, radiusKm), kind, maxCells);
}

// Atualização diária: recoleta as áreas coletadas há mais tempo.
export async function collectStale(kind: Kind, maxCells: number): Promise<CollectResult[]> {
  const { data, error } = await createAdminClient().rpc("stale_collection_cells", { p_kind: kind, p_stale_after: STALE_AFTER, p_limit: maxCells });
  if (error) throw error;
  return data?.length ? collectCells(data as string[], kind, maxCells) : [];
}

async function collectCells(cells: string[], kind: Kind, maxCells: number): Promise<CollectResult[]> {
  const db = createAdminClient();
  const { data: enabled } = await db.from("integrations").select("id").eq("enabled", true);
  const enabledIds = new Set((enabled ?? []).map((i) => i.id));
  const runners = RUNNERS[kind].filter((r) => enabledIds.has(r.id) && r.enabled());
  if (!runners.length) return [];

  const { data: claimed, error } = await db.rpc("claim_collection_cells", {
    p_cells: cells, p_kind: kind, p_stale_after: STALE_AFTER, p_limit: maxCells,
  });
  if (error) throw error;

  const results: CollectResult[] = [];
  for (const cell of (claimed ?? []) as string[]) {
    let cellError: string | null = null;
    for (const runner of runners) {
      try {
        const r = await log(db, runner.id, { cell, kind }, () => runner.run(db, cellBBox(cell)));
        results.push({ cell, kind, source: runner.id, ok: true, records: r.records });
      } catch (e) {
        cellError = e instanceof Error ? e.message : JSON.stringify(e);
        results.push({ cell, kind, source: runner.id, ok: false, error: cellError });
      }
    }
    await db
      .from("collection_cells")
      .update(cellError ? { status: "erro", last_error: cellError } : { status: "ok", collected_at: new Date().toISOString(), last_error: null })
      .eq("cell", cell)
      .eq("kind", kind);
  }

  await refreshMedia(db, kind);
  return results;
}

// Fotos e textos livres, do mais certo ao mais trabalhoso: foto indicada no próprio OSM, enriquecimento
// pela Wikidata e, por último, busca por posição + nome. `near` limita a busca à região que o usuário está vendo.
// `deadline` (ms) evita estourar o tempo da função: o que sobrar continua na próxima execução.
export async function refreshMedia(db: SupabaseClient, kind: Kind, deadline = Date.now() + 120_000, near?: Near) {
  const { data: wikidata } = await db.from("integrations").select("enabled").eq("id", "wikidata").single();
  if (!wikidata?.enabled) return; // fonte desligada no painel admin
  await log(db, "wikidata", { kind, etapa: "fotos e textos" }, async () => {
    let total = 0;
    for (let n = 50, i = 0; !near && n === 50 && i < 4 && Date.now() < deadline; i++) total += n = await photosFromHints(db, kind, 50, deadline);
    for (let n = 150, i = 0; n === 150 && i < 3 && Date.now() < deadline; i++) total += n = await enrichPlaces(db, kind, 150);
    for (let n = 150, i = 0; n === 150 && i < 2 && Date.now() < deadline; i++) total += n = await discoverMedia(db, kind, 150, deadline, near);
    return { records: total };
  }).catch(() => undefined);
}

// Fotos da região que alguém está vendo, antes da fila nacional (ida e volta de ~1 min, depois da resposta).
export async function areaMedia(center: LatLng, radiusKm: number) {
  const db = createAdminClient();
  const deadline = Date.now() + 60_000;
  for (const kind of ["attraction", "accommodation"] as const) await refreshMedia(db, kind, deadline, { ...center, radiusKm: Math.min(radiusKm, 30) });
}

// Situação da coleta na área, para avisar o usuário quando os dados ainda estão chegando.
export async function collectionStatus(center: LatLng, radiusKm: number, kind: Kind) {
  const cells = cellsForCircle(center, radiusKm);
  const db = createAdminClient();
  const { data } = await db.from("collection_cells").select("status, collected_at, started_at").eq("kind", kind).in("cell", cells);
  const done = (data ?? []).filter((c) => c.status === "ok");
  const oldest = done.map((c) => c.collected_at as string).sort()[0] ?? null;
  const recent = Date.now() - 10 * 60_000; // coleta travada há mais de 10 min volta para a fila
  const collecting = (data ?? []).filter((c) => c.status === "coletando" && new Date(c.started_at as string).getTime() > recent).length;
  const failing = (data ?? []).filter((c) => c.status === "erro").length;
  return { total: cells.length, done: done.length, collecting, failing, oldestCollectedAt: oldest };
}

const DEFAULT_CELL_SECONDS = 40; // mediana medida em produção (out/2026): consulta Overpass + gravação

// Segundos típicos por área: mediana das últimas coletas bem-sucedidas (a fila é processada uma área por vez).
export async function secondsPerCell(): Promise<number> {
  const { data } = await createAdminClient().from("collection_logs").select("started_at, finished_at")
    .eq("integration_id", "osm").eq("status", "ok").not("area->cell", "is", null).order("started_at", { ascending: false }).limit(30);
  const durations = (data ?? []).map((l) => (new Date(l.finished_at as string).getTime() - new Date(l.started_at as string).getTime()) / 1000).sort((a, b) => a - b);
  return durations.length >= 5 ? Math.round(durations[Math.floor(durations.length / 2)]) : DEFAULT_CELL_SECONDS;
}
