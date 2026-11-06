import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NormalizedAttraction } from "@/integrations/types";
import { slugify } from "@/modules/accommodations/dedup";

export type AttractionIngestStats = { created: number; updated: number };

// shortcut: sem deduplicação entre fontes (hoje só há OSM, onde o id é único); adicionar ao entrar a 2ª fonte.
export async function ingestAttractions(db: SupabaseClient, records: NormalizedAttraction[]): Promise<AttractionIngestStats> {
  const stats = { created: 0, updated: 0 };
  const now = new Date().toISOString();

  for (const r of records) {
    const fields = {
      name: r.name, category_id: r.categoryId, location: `SRID=4326;POINT(${r.lng} ${r.lat})`,
      address: r.address, city: r.city, state: r.state, phone: r.phone, website: r.website,
      opening_hours: r.openingHours, fee: r.fee, fee_text: r.feeText, wikidata_id: r.wikidataId, social: r.social,
      last_checked_at: now,
    };
    const { data: known } = await db
      .from("source_records")
      .select("id, attraction_id")
      .eq("integration_id", r.integrationId)
      .eq("external_id", r.externalId)
      .maybeSingle();

    if (known?.attraction_id) {
      // A descrição da fonte só substitui se ainda não houver uma melhor (Wikipédia/Wikidata).
      await db.from("attractions").update(fields).eq("id", known.attraction_id);
      if (r.description) {
        await db.from("attractions").update({ description: r.description, description_source: "osm" }).eq("id", known.attraction_id).or("description_source.is.null,description_source.eq.osm");
      }
      await db.from("source_records").update({ raw: r.raw, last_checked_at: now }).eq("id", known.id);
      stats.updated++;
      continue;
    }

    // Upsert pelo slug: o slug leva o id do OSM, então um igual é a órfã que ficou sem source_record numa falha anterior.
    const { data: created, error } = await db
      .from("attractions")
      .upsert({
        ...fields,
        slug: `${slugify(r.name)}-${r.integrationId}-${r.externalId.replace(/\W+/g, "")}`,
        description: r.description, description_source: r.description ? "osm" : null,
        confidence: 0.6, verification_status: "nao_verificado",
      }, { onConflict: "slug" })
      .select("id")
      .single();
    if (error) throw error;
    const { error: srcError } = await db.from("source_records").insert({
      integration_id: r.integrationId, external_id: r.externalId, attraction_id: created.id,
      source_url: r.sourceUrl, info_type: "atracao", raw: r.raw,
    });
    if (srcError) throw srcError;
    stats.created++;
  }
  return stats;
}
