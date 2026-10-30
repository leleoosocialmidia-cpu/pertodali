import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { osmAccommodations } from "@/integrations/osm/overpass";
import type { AccommodationSource } from "@/integrations/types";
import { ingestAccommodations } from "@/modules/accommodations/ingest";
import type { LatLng } from "@/modules/geo/coords";
import { cellBBox, cellsForCircle } from "./cells";

const SOURCES: AccommodationSource[] = [osmAccommodations];
const STALE_AFTER = "30 days";

export type CollectResult = { cell: string; source: string; ok: boolean; records?: number; error?: string };

// Coleta as células ainda não coletadas (ou vencidas) ao redor do ponto. Uma fonte com erro não interrompe as outras.
export async function collectAccommodations(center: LatLng, radiusKm: number, maxCells = 4): Promise<CollectResult[]> {
  const db = createAdminClient();
  const { data: enabled } = await db.from("integrations").select("id").eq("enabled", true);
  const enabledIds = new Set((enabled ?? []).map((i) => i.id));
  const sources = SOURCES.filter((s) => enabledIds.has(s.id) && s.enabled());
  if (!sources.length) return [];

  const { data: claimed, error } = await db.rpc("claim_collection_cells", {
    p_cells: cellsForCircle(center, radiusKm),
    p_kind: "accommodation",
    p_stale_after: STALE_AFTER,
    p_limit: maxCells,
  });
  if (error) throw error;

  const results: CollectResult[] = [];
  for (const cell of (claimed ?? []) as string[]) {
    let cellOk = true;
    for (const source of sources) {
      const { data: log } = await db
        .from("collection_logs")
        .insert({ integration_id: source.id, status: "running", area: { cell } })
        .select("id")
        .single();
      try {
        const records = await source.fetchAccommodations(cellBBox(cell));
        const stats = await ingestAccommodations(db, records);
        await db.from("collection_logs").update({ status: "ok", records: records.length, finished_at: new Date().toISOString(), area: { cell, ...stats } }).eq("id", log?.id);
        results.push({ cell, source: source.id, ok: true, records: records.length });
      } catch (e) {
        cellOk = false;
        const message = e instanceof Error ? e.message : String(e);
        await db.from("collection_logs").update({ status: "error", error: message, finished_at: new Date().toISOString() }).eq("id", log?.id);
        results.push({ cell, source: source.id, ok: false, error: message });
      }
    }
    await db
      .from("collection_cells")
      .update(cellOk ? { status: "ok", collected_at: new Date().toISOString(), last_error: null } : { status: "erro", last_error: results.at(-1)?.error })
      .eq("cell", cell)
      .eq("kind", "accommodation");
  }
  return results;
}

// Situação da coleta na área, para avisar o usuário quando os dados ainda estão chegando.
export async function collectionStatus(center: LatLng, radiusKm: number) {
  const cells = cellsForCircle(center, radiusKm);
  const db = createAdminClient();
  const { data } = await db.from("collection_cells").select("status, collected_at").eq("kind", "accommodation").in("cell", cells);
  const done = (data ?? []).filter((c) => c.status === "ok");
  const oldest = done.map((c) => c.collected_at as string).sort()[0] ?? null;
  return { total: cells.length, done: done.length, oldestCollectedAt: oldest };
}
