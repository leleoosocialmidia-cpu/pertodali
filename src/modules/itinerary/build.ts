import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dedupeByName, planItinerary, type PlaceInput } from "./plan";

const list = z.preprocess((v) => (v === undefined ? [] : [v].flat()), z.array(z.string().regex(/^[\w-]{1,120}$/)).max(50));
export const itineraryParams = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  label: z.string().max(200).catch("Ponto de partida"),
  dias: z.coerce.number().int().min(1).max(7).catch(2),
  r: z.coerce.number().min(1).max(100).catch(30),
  cat: list.catch([]),
  sem: list.catch([]),
});
export type ItineraryParams = z.infer<typeof itineraryParams>;

export type ItineraryPlace = PlaceInput & { slug: string; category_id: string; has_wiki: boolean; photo_url: string | null; fee: string | null };

// Mesma lógica para exibir e para salvar o roteiro.
export async function buildItinerary(p: ItineraryParams) {
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.rpc("attractions_nearby", { p_lat: p.lat, p_lng: p.lng, p_radius_km: p.r }),
    supabase.from("attraction_categories").select("id, label"),
  ]);
  const labels = new Map((cats ?? []).map((c) => [c.id, c.label as string]));
  // Sem restaurantes/bares no roteiro: são pausas, não destinos (e a cobertura é parcial).
  const places: ItineraryPlace[] = dedupeByName(((data ?? []) as Omit<ItineraryPlace, "category">[])
    .filter((a) => !["restaurante", "bar_cafe"].includes(a.category_id))
    .filter((a) => !p.cat.length || p.cat.includes(a.category_id))
    .filter((a) => !p.sem.includes(a.slug))
    .map((a) => ({ ...a, category: a.category_id, priority: Number(a.has_wiki) * 2 + Number(!!a.photo_url) }))
    // Mais conhecidos primeiro (com Wikipédia/foto), limitados para o roteiro caber nos dias.
    .sort((a, b) => b.priority - a.priority))
    .slice(0, p.dias * 6);

  const hours = new Map(
    ((await supabase.from("attractions").select("id, opening_hours").in("id", places.map((x) => x.id))).data ?? []).map((d) => [d.id, d.opening_hours as string | null]),
  );
  return { plan: planItinerary({ lat: p.lat, lng: p.lng }, places, p.dias), places, labels, hours };
}
