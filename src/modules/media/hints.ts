import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchCommonsPhotos, firstFileInCategory, parseCommonsHint } from "@/integrations/wikidata/wikimedia";
import { placeColumn, placeTable, type PlaceKind } from "./enrich";

// Foto indicada pelo próprio OpenStreetMap (arquivo ou categoria do Commons): sem adivinhação por nome.
// A dica é apagada depois de usada, com ou sem foto (licença não livre não é exibida).
export async function photosFromHints(db: SupabaseClient, kind: PlaceKind, limit = 50, deadline = Infinity): Promise<number> {
  const { data, error } = await db.from(placeTable(kind)).select("id, photo_hint")
    .not("photo_hint", "is", null).is("photo_url", null).is("merged_into", null).limit(limit);
  if (error) throw error;
  if (!data?.length) return 0;

  const fileOf = new Map<string, string>();
  for (const p of data) {
    if (Date.now() > deadline) break;
    const hint = parseCommonsHint(p.photo_hint as string);
    const file = hint && ("file" in hint ? hint.file : await firstFileInCategory(hint.category).catch(() => null));
    if (file) fileOf.set(p.id, file);
  }
  const photos = fileOf.size ? await fetchCommonsPhotos([...new Set(fileOf.values())]) : new Map();
  let found = 0;
  for (const p of data) {
    const file = fileOf.get(p.id);
    const photo = file ? photos.get(file) : undefined;
    if (!photo && !fileOf.has(p.id) && Date.now() > deadline) continue; // não chegou a ser tentado: fica para depois
    await db.from(placeTable(kind)).update(photo
      ? { photo_url: photo.url, photo_page_url: photo.pageUrl, photo_author: photo.author, photo_license: photo.license, photo_hint: null }
      : { photo_hint: null }).eq("id", p.id);
    if (photo) {
      found++;
      await db.from("source_records").upsert(
        { integration_id: "wikimedia_commons", external_id: file, source_url: photo.pageUrl, info_type: "foto", [placeColumn(kind)]: p.id },
        { onConflict: "integration_id,external_id", ignoreDuplicates: true },
      );
    }
  }
  console.log(`fotos indicadas pelo OSM (${kind}): ${found} de ${data.length}`);
  return data.length;
}
