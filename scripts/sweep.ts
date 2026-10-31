// Varredura semanal do Brasil: lê os arquivos GeoJSON (sequência) gerados pelo osmium a partir do extrato
// oficial do OpenStreetMap (Geofabrik) e grava hospedagens e atrações no banco com a mesma ingestão da coleta por região.
// Uso: npx tsx --conditions=react-server scripts/sweep.ts hospedagens.geojsonseq atracoes.geojsonseq [minutos de fotos]
//      npx tsx --conditions=react-server scripts/sweep.ts filtros   → filtros do osmium (linha 1 hospedagens, linha 2 atrações)
// Roda no GitHub Actions (.github/workflows/varredura-semanal.yml); precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { createAdminClient } from "@/lib/supabase/admin";
import { featureToElement, normalizeOsm } from "@/integrations/osm/normalize";
import { OSMIUM_ATTRACTION_FILTERS, isTouristAttraction, normalizeOsmAttraction } from "@/integrations/osm/attractions";
import { TOURISM } from "@/integrations/osm/overpass";
import { ingestAccommodations } from "@/modules/accommodations/ingest";
import { ingestAttractions } from "@/modules/attractions/ingest";
import { cellId } from "@/modules/collection/cells";
import { refreshMedia } from "@/modules/collection/collect";

const MAX_DB_BYTES = 420 * 1024 * 1024; // folga sob os 500 MB do plano grátis
const WORKERS = 6;
const CHUNK = 100;

async function* elements(path: string) {
  for await (const line of createInterface({ input: createReadStream(path) })) {
    const json = line.replace(/^\x1e/, "").trim();
    if (!json) continue;
    const el = featureToElement(JSON.parse(json));
    if (el) yield el;
  }
}

async function parallel<T>(items: T[], fn: (chunk: T[]) => Promise<void>) {
  const chunks = Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (next < chunks.length) {
      await fn(chunks[next++]);
      if (++done % 50 === 0) console.log(`  ${done}/${chunks.length} lotes`);
    }
  }));
}

async function main() {
  if (process.argv[2] === "filtros") {
    console.log(`nwr/tourism=${TOURISM.split("|").join(",")}`);
    console.log(OSMIUM_ATTRACTION_FILTERS.join(" "));
    return;
  }
  const [accPath, attPath, mediaMin = "30"] = process.argv.slice(2);
  if (!accPath || !attPath) throw new Error("uso: sweep.ts hospedagens.geojsonseq atracoes.geojsonseq [minutos]");
  const db = createAdminClient();
  const sizeOk = async () => {
    const { data, error } = await db.rpc("db_size_bytes");
    if (error) throw error;
    console.log(`banco: ${(Number(data) / 1024 / 1024).toFixed(0)} MB`);
    return Number(data) < MAX_DB_BYTES;
  };
  const cells = new Set<string>();

  for (const kind of ["accommodation", "attraction"] as const) {
    if (!(await sizeOk())) { console.error("banco perto do limite do plano grátis: varredura interrompida"); process.exitCode = 1; break; }
    const records = [];
    for await (const el of elements(kind === "accommodation" ? accPath : attPath)) {
      const r = kind === "accommodation" ? normalizeOsm(el) : isTouristAttraction(el.tags ?? {}) ? normalizeOsmAttraction(el) : null;
      if (r) records.push(r);
    }
    // Vizinhos no mesmo lote: a deduplicação compara com o que já foi gravado.
    records.sort((a, b) => cellId(a.lat, a.lng).localeCompare(cellId(b.lat, b.lng)));
    console.log(`${kind}: ${records.length} registros`);

    const { data: entry } = await db.from("collection_logs").insert({ integration_id: "osm", status: "running", area: { escopo: "brasil", kind } }).select("id").single();
    const totals: Record<string, number> = {};
    let failed = 0;
    await parallel(records as never[], async (chunk) => {
      try {
        const stats = kind === "accommodation" ? await ingestAccommodations(db, chunk) : await ingestAttractions(db, chunk);
        for (const [k, v] of Object.entries(stats)) totals[k] = (totals[k] ?? 0) + v;
      } catch (e) {
        failed += chunk.length;
        console.error("lote falhou:", e instanceof Error ? e.message : e);
      }
    });
    for (const r of records as { lat: number; lng: number }[]) cells.add(cellId(r.lat, r.lng));
    await db.from("collection_logs").update({
      status: failed ? "error" : "ok", records: records.length, finished_at: new Date().toISOString(),
      error: failed ? `${failed} registros não gravados` : null, area: { escopo: "brasil", kind, ...totals },
    }).eq("id", entry?.id);
    console.log(`${kind}:`, totals, failed ? `${failed} com erro` : "");
  }

  // Áreas com algum lugar ficam "coletadas" para os dois tipos: a busca não espera a coleta por região.
  const now = new Date().toISOString();
  const rows = [...cells].flatMap((cell) => (["accommodation", "attraction"] as const).map((kind) => ({ cell, kind, status: "ok", collected_at: now, last_error: null })));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("collection_cells").upsert(rows.slice(i, i + 500), { onConflict: "cell,kind" });
    if (error) throw error;
  }
  console.log(`${cells.size} áreas marcadas como coletadas`);

  // Fotos e textos livres (Wikimedia, 1 pedido/s): avança o quanto der no tempo reservado; o cron diário continua.
  const deadline = Date.now() + Number(mediaMin) * 60_000;
  while (Date.now() < deadline) {
    const round = Date.now();
    for (const kind of ["attraction", "accommodation"] as const) await refreshMedia(db, kind, deadline);
    if (Date.now() - round < 5_000) break; // nada pendente (ou fonte desligada no painel)
  }
  await sizeOk();
}

if (process.argv[1]?.endsWith("sweep.ts")) main().catch((e) => { console.error(e); process.exit(1); });
