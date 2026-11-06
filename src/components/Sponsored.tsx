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
    <aside aria-label="Patrocinado" className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/40">
      <p className="mb-3 text-sm">
        <span className="font-semibold text-amber-900 dark:text-amber-200">Patrocinado</span>
        <span className="text-xs text-zinc-600 dark:text-zinc-400"> · fora da ordem dos resultados</span>
      </p>
      <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
        {rows.map((r) => (
          <li key={r.sponsorship_id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {/* Selo em cada item: continua marcado mesmo quando o bloco quebra em linhas. */}
            <span className="rounded-full border border-amber-300 bg-white px-2 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-zinc-900 dark:text-amber-200">Patrocinado</span>
            <a href={`/ir?t=patrocinado&id=${r.sponsorship_id}`} rel="sponsored" className="font-medium underline underline-offset-2">{r.name}</a>
            <span className="text-zinc-600 dark:text-zinc-400">{r.kind === "hospedagem" ? "Hospedagem" : "Atração"}{r.city && ` · ${r.city}`} · {formatDistance(r.distance_m)} em linha reta</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
