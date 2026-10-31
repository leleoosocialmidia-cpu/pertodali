import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchCommonsPhotos, fetchEntities, fetchWikipediaExtracts } from "@/integrations/wikidata/wikimedia";

export type PlaceKind = "accommodation" | "attraction";
export const placeTable = (kind: PlaceKind) => (kind === "accommodation" ? "accommodations" : "attractions");
export const placeColumn = (kind: PlaceKind) => (kind === "accommodation" ? "accommodation_id" : "attraction_id");

// Completa lugares que têm Wikidata: descrição (Wikipédia > Wikidata > OSM), foto livre com autor/licença e site oficial.
// Cadastros do próprio estabelecimento não são alterados.
export async function enrichPlaces(db: SupabaseClient, kind: PlaceKind, limit = 150): Promise<number> {
  let query = db
    .from(placeTable(kind))
    .select("id, wikidata_id, website, description_source")
    .not("wikidata_id", "is", null)
    .is("enriched_at", null)
    .limit(limit);
  if (kind === "accommodation") query = query.is("owner_id", null);
  const { data: pending, error } = await query;
  if (error) throw error;
  if (!pending?.length) return 0;

  const entities = await fetchEntities([...new Set(pending.map((a) => a.wikidata_id as string))]);
  const images = [...new Set([...entities.values()].map((e) => e.image).filter((f): f is string => !!f))];
  const titles = [...new Set([...entities.values()].map((e) => e.ptwikiTitle).filter((t): t is string => !!t))];
  const photos = await fetchCommonsPhotos(images);
  const extracts = await fetchWikipediaExtracts(titles); // em sequência: menos pressão nos servidores Wikimedia

  const now = new Date().toISOString();
  for (const a of pending) {
    const e = entities.get(a.wikidata_id as string);
    const update: Record<string, unknown> = { enriched_at: now };
    const sources: { integration_id: string; external_id: string; source_url: string; info_type: string }[] = [];

    if (e) {
      sources.push({ integration_id: "wikidata", external_id: e.id, source_url: `https://www.wikidata.org/wiki/${e.id}`, info_type: "descricao" });
      const extract = e.ptwikiTitle ? extracts.get(e.ptwikiTitle) : undefined;
      if (extract) {
        const url = `https://pt.wikipedia.org/wiki/${encodeURIComponent(e.ptwikiTitle!.replace(/ /g, "_"))}`;
        Object.assign(update, { description: extract, description_source: "wikipedia", wikipedia_url: url });
        sources.push({ integration_id: "wikipedia", external_id: e.ptwikiTitle!, source_url: url, info_type: "descricao" });
      } else if (e.description && a.description_source !== "osm") {
        Object.assign(update, { description: e.description, description_source: "wikidata" });
      }
      const photo = e.image ? photos.get(e.image) : undefined;
      if (photo) {
        Object.assign(update, { photo_url: photo.url, photo_page_url: photo.pageUrl, photo_author: photo.author, photo_license: photo.license });
        sources.push({ integration_id: "wikimedia_commons", external_id: e.image!, source_url: photo.pageUrl, info_type: "foto" });
      }
      if (e.website && !a.website) update.website = e.website;
    }

    await db.from(placeTable(kind)).update(update).eq("id", a.id);
    if (sources.length) {
      await db.from("source_records").upsert(sources.map((s) => ({ ...s, [placeColumn(kind)]: a.id })), { onConflict: "integration_id,external_id", ignoreDuplicates: true });
    }
  }
  return pending.length;
}
