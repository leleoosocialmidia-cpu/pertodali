import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NormalizedAccommodation } from "@/integrations/types";
import { AUTO_MERGE, REVIEW, matchScore, slugify } from "./dedup";

export type IngestStats = { created: number; updated: number; merged: number; review: number };

const point = (r: NormalizedAccommodation) => `SRID=4326;POINT(${r.lng} ${r.lat})`;

// shortcut: algumas consultas por registro; trocar por lote (upsert em massa + RPC) se a coleta ficar lenta.
export async function ingestAccommodations(db: SupabaseClient, records: NormalizedAccommodation[]): Promise<IngestStats> {
  const stats: IngestStats = { created: 0, updated: 0, merged: 0, review: 0 };
  const now = new Date().toISOString();

  for (const r of records) {
    const { data: known } = await db
      .from("source_records")
      .select("id, accommodation_id, accommodations(owner_id)")
      .eq("integration_id", r.integrationId)
      .eq("external_id", r.externalId)
      .maybeSingle();

    let accommodationId: string;
    const owned = !!(known?.accommodations as unknown as { owner_id: string | null } | null)?.owner_id;

    if (known?.accommodation_id) {
      accommodationId = known.accommodation_id;
      // Dados informados pelo proprietário têm prioridade sobre a fonte coletiva.
      await db
        .from("accommodations")
        .update({
          name: r.name, type_id: r.typeId, location: point(r), address: r.address, city: r.city, state: r.state,
          phone: r.phone, website: r.website, description: r.description, social: r.social, last_checked_at: now,
        })
        .eq("id", accommodationId)
        .is("owner_id", null);
      await db
        .from("source_records")
        .update({ raw: r.raw, source_url: r.sourceUrl, last_checked_at: now, verification_status: "nao_verificado" })
        .eq("id", known.id);
      stats.updated++;
    } else {
      const { data: candidates, error } = await db.rpc("accommodation_match_candidates", { p_lat: r.lat, p_lng: r.lng, p_name: r.name });
      if (error) throw error;

      const best = (candidates ?? [])
        .map((c: { id: string; phone: string | null; website: string | null; distance_m: number; name_similarity: number }) => ({
          id: c.id,
          ...matchScore({
            nameSimilarity: c.name_similarity, distanceM: c.distance_m,
            phoneA: r.phone, phoneB: c.phone, websiteA: r.website, websiteB: c.website,
          }),
        }))
        .sort((a: { score: number }, b: { score: number }) => b.score - a.score)[0];

      if (best && best.score >= AUTO_MERGE) {
        accommodationId = best.id;
        await db.from("accommodations").update({ last_checked_at: now }).eq("id", accommodationId);
        stats.merged++;
      } else {
        const { data: created, error: insertError } = await db
          .from("accommodations")
          .insert({
            slug: `${slugify(r.name)}-${r.integrationId}-${r.externalId.replace(/\W+/g, "")}`,
            name: r.name, type_id: r.typeId, location: point(r), address: r.address, city: r.city, state: r.state,
            phone: r.phone, website: r.website, description: r.description, social: r.social,
            confidence: 0.6, verification_status: "nao_verificado",
          })
          .select("id")
          .single();
        if (insertError) throw insertError;
        accommodationId = created.id;
        stats.created++;

        if (best && best.score >= REVIEW) {
          const [a, b] = [accommodationId, best.id].sort();
          await db.from("duplicate_candidates").upsert({ a_id: a, b_id: b, score: best.score, reasons: best.reasons }, { onConflict: "a_id,b_id" });
          stats.review++;
        }
      }

      const { error: srcError } = await db.from("source_records").insert({
        integration_id: r.integrationId, external_id: r.externalId, accommodation_id: accommodationId,
        source_url: r.sourceUrl, info_type: "hospedagem", raw: r.raw,
      });
      if (srcError) throw srcError;
    }

    // O responsável decide as comodidades: uma removida por ele não volta pela fonte coletiva.
    if (r.amenities.length && !owned) {
      await db
        .from("accommodation_amenities")
        .upsert(r.amenities.map((amenity_id) => ({ accommodation_id: accommodationId, amenity_id })), { ignoreDuplicates: true });
    }
  }
  return stats;
}
