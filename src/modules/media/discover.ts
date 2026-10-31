import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchCommonsPhotos, fetchEntities, geosearch, type GeoHit } from "@/integrations/wikidata/wikimedia";
import { haversineMeters } from "@/modules/geo/coords";
import { fileMatches, labelMatches } from "./match";
import { placeColumn, placeTable, type PlaceKind } from "./enrich";

const MAX_DISTANCE_M = 300;
type Place = { id: string; name: string; lat: number; lng: number; photo_url: string | null };
export type Near = { lat: number; lng: number; radiusKm: number };

// Para lugares sem vínculo com a Wikidata: procura por posição + nome um item da Wikidata
// (o enriquecimento traz foto e texto depois) e, se não achar, uma foto do Commons com o nome do lugar no título.
// Uma consulta por quadrado de 0,1° (~11 km), cobrindo todos os lugares dele.
export async function discoverMedia(db: SupabaseClient, kind: PlaceKind, limit = 150, deadline = Infinity, near?: Near): Promise<number> {
  let query = db.from(placeTable(kind)).select("id, name, lat, lng, photo_url")
    .is("wikidata_id", null).is("wiki_checked_at", null).is("merged_into", null).limit(limit);
  if (near) {
    const dLat = near.radiusKm / 111.32, dLng = near.radiusKm / (111.32 * Math.cos((near.lat * Math.PI) / 180));
    query = query.gte("lat", near.lat - dLat).lte("lat", near.lat + dLat).gte("lng", near.lng - dLng).lte("lng", near.lng + dLng);
  }
  if (kind === "accommodation") query = query.is("owner_id", null);
  const { data, error } = await query;
  if (error) throw error;
  const places = (data ?? []) as Place[];
  if (!places.length) return 0;

  const buckets = Map.groupBy(places, (p) => `${Math.round(p.lat * 10)}_${Math.round(p.lng * 10)}`);
  const now = new Date().toISOString();

  for (const [key, group] of buckets) {
    if (Date.now() > deadline) break; // o resto fica para a próxima execução (sem wiki_checked_at)
    const [blat, blng] = key.split("_").map((n) => Number(n) / 10);
    const near = (hits: GeoHit[], p: Place) =>
      hits.map((h) => ({ ...h, d: haversineMeters(p, { lat: h.lat, lng: h.lon }) })).filter((h) => h.d <= MAX_DISTANCE_M).sort((a, b) => a.d - b.d);

    // 1) Wikidata: item próximo com o mesmo nome.
    const items = await geosearch("wikidata", blat, blng);
    const candidateIds = [...new Set(group.flatMap((p) => near(items, p).map((h) => h.title)))];
    const entities = candidateIds.length ? await fetchEntities(candidateIds) : new Map();
    const unmatched: Place[] = [];
    for (const p of group) {
      const hit = near(items, p).find((h) => labelMatches(p.name, entities.get(h.title)?.label ?? ""));
      if (hit) await db.from(placeTable(kind)).update({ wikidata_id: hit.title, enriched_at: null }).eq("id", p.id);
      else if (!p.photo_url) unmatched.push(p);
    }

    // 2) Commons: foto geolocalizada perto do lugar, com o nome dele no título do arquivo.
    if (unmatched.length) {
      const files = await geosearch("commons", blat, blng);
      const chosen = new Map<string, string>(); // lugar -> arquivo
      for (const p of unmatched) {
        const hit = near(files, p).find((h) => fileMatches(p.name, h.title));
        if (hit) chosen.set(p.id, hit.title.replace(/^File:/, ""));
      }
      const photos = chosen.size ? await fetchCommonsPhotos([...new Set(chosen.values())]) : new Map();
      for (const [id, file] of chosen) {
        const photo = photos.get(file);
        if (!photo) continue; // licença não livre: não exibimos
        await db.from(placeTable(kind)).update({ photo_url: photo.url, photo_page_url: photo.pageUrl, photo_author: photo.author, photo_license: photo.license }).eq("id", id);
        await db.from("source_records").upsert(
          { integration_id: "wikimedia_commons", external_id: file, source_url: photo.pageUrl, info_type: "foto", [placeColumn(kind)]: id },
          { onConflict: "integration_id,external_id", ignoreDuplicates: true },
        );
      }
    }

    await db.from(placeTable(kind)).update({ wiki_checked_at: now }).in("id", group.map((p) => p.id));
  }
  return places.length;
}
