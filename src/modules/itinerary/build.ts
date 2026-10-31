import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dedupeByName, planItinerary, scheduleDay, type PlaceInput } from "./plan";

const list = (item: z.ZodString) => z.preprocess((v) => (v === undefined ? [] : [v].flat()), z.array(item).max(50));
const slug = z.string().regex(/^[\w-]{1,120}$/);
export const itineraryParams = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  label: z.string().max(200).catch("Ponto de partida"),
  dias: z.coerce.number().int().min(1).max(7).catch(2),
  r: z.coerce.number().min(1).max(100).catch(20),
  cat: list(slug).catch([]),
  // Paradas escolhidas pelo usuário: "dia:slug" (ex.: 2:cachoeira-x).
  p: list(z.string().regex(/^[1-7]:[\w-]{1,120}$/)).catch([]),
});
export type ItineraryParams = z.infer<typeof itineraryParams>;

export type ItineraryPlace = PlaceInput & { slug: string; category_id: string; has_wiki: boolean; photo_url: string | null; fee: string | null; distance_m: number | null };

export const MAX_OPTIONS = 60;

// Mesma lógica para exibir e para salvar o roteiro.
export async function buildItinerary(p: ItineraryParams) {
  const supabase = await createClient();
  const picks = p.p.map((x) => ({ day: Number(x.split(":")[0]), slug: x.split(":")[1] })).filter((x) => x.day <= p.dias);
  const [{ data }, { data: cats }, { data: chosenRows }] = await Promise.all([
    supabase.rpc("attractions_nearby", { p_lat: p.lat, p_lng: p.lng, p_radius_km: p.r }),
    supabase.from("attraction_categories").select("id, label"),
    // As escolhidas são buscadas à parte: continuam no roteiro mesmo se o raio diminuir.
    picks.length
      ? supabase.from("attractions").select("id, slug, name, category_id, lat, lng, photo_url, fee, wikidata_id, opening_hours").in("slug", picks.map((x) => x.slug)).is("merged_into", null)
      : Promise.resolve({ data: [] }),
  ]);
  const labels = new Map((cats ?? []).map((c) => [c.id, c.label as string]));
  const hours = new Map((chosenRows ?? []).map((d) => [d.id, d.opening_hours as string | null]));
  const bySlug = new Map((chosenRows ?? []).map((a) => [a.slug, {
    ...a, category: a.category_id, has_wiki: !!a.wikidata_id, distance_m: null,
  } as ItineraryPlace]));

  const days = Array.from({ length: p.dias }, (_, i) => scheduleDay({ lat: p.lat, lng: p.lng }, i + 1,
    picks.filter((x) => x.day === i + 1).map((x) => bySlug.get(x.slug)).filter((x): x is ItineraryPlace => !!x)));
  const chosen = new Set(picks.map((x) => x.slug));

  // Sem restaurantes/bares nas opções: são pausas, não destinos (e a cobertura é parcial).
  const nearby: ItineraryPlace[] = dedupeByName(((data ?? []) as Omit<ItineraryPlace, "category">[])
    .filter((a) => !["restaurante", "bar_cafe"].includes(a.category_id))
    .map((a) => ({ ...a, category: a.category_id, priority: Number(a.has_wiki) * 2 + Number(!!a.photo_url) })));
  const categories = [...new Set(nearby.map((a) => a.category_id))].map((id) => ({ id, label: labels.get(id) ?? id }));
  // Mais conhecidos (com Wikipédia/foto) primeiro; depois os mais próximos.
  const options = nearby
    .filter((a) => !chosen.has(a.slug) && (!p.cat.length || p.cat.includes(a.category_id)))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (a.distance_m ?? 0) - (b.distance_m ?? 0));

  // Sugestão automática: o mesmo planejador de antes, só sobre as opções (o usuário aplica se quiser).
  const auto = planItinerary({ lat: p.lat, lng: p.lng }, options.slice(0, p.dias * 6), p.dias);
  const suggestion = auto.days.flatMap((d) => d.stops.map((s) => `${d.day}:${s.place.slug}`));

  return { plan: { days }, options, totalOptions: options.length, categories, labels, hours, suggestion };
}
