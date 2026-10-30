import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_RADIUS_KM, MAX_RADIUS_KM } from "@/modules/geo/coords";
import { Explorer, type NearbyItem } from "./Explorer";

export const metadata = { title: "Explorar" };

const paramsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  r: z.coerce.number().positive().max(MAX_RADIUS_KM).catch(DEFAULT_RADIUS_KM).default(DEFAULT_RADIUS_KM),
  label: z.string().max(300).catch("Ponto selecionado").default("Ponto selecionado"),
});

export default function Page({ searchParams }: PageProps<"/explorar">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Explorar a região</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/explorar">, "searchParams">) {
  const raw = await searchParams;
  const parsed = paramsSchema.safeParse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const p = parsed.success ? parsed.data : { r: DEFAULT_RADIUS_KM, label: "", lat: undefined, lng: undefined };

  if (p.lat === undefined || p.lng === undefined) {
    return <Explorer center={null} radiusKm={p.r} accommodations={[]} attractions={[]} error={parsed.success ? undefined : "Endereço da busca inválido."} />;
  }

  const supabase = await createClient();
  const args = { p_lat: p.lat, p_lng: p.lng, p_radius_km: p.r };
  const [acc, att, types, cats] = await Promise.all([
    supabase.rpc("accommodations_nearby", args),
    supabase.rpc("attractions_nearby", args),
    supabase.from("accommodation_types").select("id, label"),
    supabase.from("attraction_categories").select("id, label"),
  ]);
  const typeLabel = new Map((types.data ?? []).map((t) => [t.id, t.label]));
  const catLabel = new Map((cats.data ?? []).map((c) => [c.id, c.label]));
  const failed = acc.error || att.error;
  if (failed) console.error("busca por raio falhou", failed);

  const accommodations: NearbyItem[] = (acc.data ?? []).map((a: Row & { type_id: string }) => ({ ...a, typeLabel: typeLabel.get(a.type_id) ?? "" }));
  const attractions: NearbyItem[] = (att.data ?? []).map((a: Row & { category_id: string }) => ({ ...a, typeLabel: catLabel.get(a.category_id) ?? "" }));

  return (
    <Explorer
      center={{ lat: p.lat, lng: p.lng, label: p.label }}
      radiusKm={p.r}
      accommodations={accommodations}
      attractions={attractions}
      error={failed ? "Não foi possível carregar os resultados. Tente novamente." : undefined}
    />
  );
}

type Row = Omit<NearbyItem, "typeLabel">;
