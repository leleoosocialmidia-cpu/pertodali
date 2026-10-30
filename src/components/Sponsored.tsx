import { createClient } from "@/lib/supabase/server";
import { formatDistance } from "@/modules/geo/coords";

type Row = { sponsorship_id: string; kind: "hospedagem" | "atracao"; slug: string; name: string; city: string | null; distance_m: number };

// Destaques pagos, sempre fora da lista orgânica e marcados; não mudam a ordenação nem o "menor preço".
export async function Sponsored({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm: number }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sponsored_nearby", { p_lat: lat, p_lng: lng, p_radius_km: radiusKm, p_limit: 2 });
  if (error) console.error("patrocinados falharam", error);
  const rows = (data ?? []) as Row[];
  if (!rows.length) return null;

  return (
    <aside aria-label="Patrocinado" className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">Patrocinado · fora da ordem dos resultados</p>
      <ul className="flex flex-col gap-1 sm:flex-row sm:gap-6">
        {rows.map((r) => (
          <li key={r.sponsorship_id} className="text-sm">
            <a href={`/ir?t=patrocinado&id=${r.sponsorship_id}`} rel="sponsored" className="font-medium underline">{r.name}</a>
            <span className="text-zinc-600 dark:text-zinc-400"> · {r.kind === "hospedagem" ? "Hospedagem" : "Atração"}{r.city && ` · ${r.city}`} · {formatDistance(r.distance_m)}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
