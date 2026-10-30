import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type GeoResult = { label: string; lat: number; lng: number; kind: string; source: "nominatim" | "geoapify" };

const CACHE_DAYS = 90;
const USER_AGENT = process.env.GEOCODER_USER_AGENT || "PertoDali/0.1 (ambiente de testes)";

export function normalizeQuery(q: string) {
  return q.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

// Política do Nominatim: no máximo 1 requisição/s somando todo o app, sem autocompletar, com cache.
// https://operations.osmfoundation.org/policies/nominatim/
// shortcut: fila por instância do servidor; com várias instâncias, coordenar pelo banco.
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run;
}

async function nominatim(q: string): Promise<GeoResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q, format: "jsonv2", countrycodes: "br", limit: "5", "accept-language": "pt-BR" }).toString();
  const res = await throttled(() => fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(8000) }));
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const data = (await res.json()) as { display_name: string; lat: string; lon: string; addresstype?: string; type: string }[];
  return data.map((d) => ({ label: d.display_name, lat: Number(d.lat), lng: Number(d.lon), kind: d.addresstype ?? d.type, source: "nominatim" }));
}

async function geoapify(q: string, apiKey: string): Promise<GeoResult[]> {
  const url = new URL("https://api.geoapify.com/v1/geocode/search");
  url.search = new URLSearchParams({ text: q, filter: "countrycode:br", lang: "pt", limit: "5", format: "json", apiKey }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`geoapify ${res.status}`);
  const data = (await res.json()) as { results: { formatted: string; lat: number; lon: number; result_type: string }[] };
  return data.results.map((d) => ({ label: d.formatted, lat: d.lat, lng: d.lon, kind: d.result_type, source: "geoapify" }));
}

export async function geocode(rawQuery: string): Promise<GeoResult[]> {
  const query = normalizeQuery(rawQuery);
  const db = createAdminClient();

  const { data: cached } = await db.from("geocode_cache").select("results, created_at").eq("query", query).maybeSingle();
  if (cached && Date.now() - new Date(cached.created_at).getTime() < CACHE_DAYS * 86_400_000) {
    return cached.results as GeoResult[];
  }

  let results: GeoResult[];
  try {
    results = await nominatim(query);
  } catch (error) {
    const key = process.env.GEOAPIFY_API_KEY;
    if (!key) throw error;
    // Reserva não é cacheada: termos de armazenamento do Geoapify ainda não verificados.
    return geoapify(query, key);
  }

  await db.from("geocode_cache").upsert({ query, provider: "nominatim", results, created_at: new Date().toISOString() });
  return results;
}
