// Varredura semanal do Brasil: lê os arquivos GeoJSON (sequência) gerados pelo osmium a partir do extrato
// oficial do OpenStreetMap (Geofabrik) e grava hospedagens e atrações no banco com a mesma ingestão da coleta por região.
// Uso: npx tsx --conditions=react-server scripts/sweep.ts hospedagens.geojsonseq atracoes.geojsonseq [minutos de fotos]
//      npx tsx --conditions=react-server scripts/sweep.ts filtros   → filtros do osmium (linha 1 hospedagens, linha 2 atrações)
// Roda no GitHub Actions (.github/workflows/varredura-semanal.yml); precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { createAdminClient } from "@/lib/supabase/admin";
import { featureToElement, normalizeOsm, sameOsmData, type OverpassElement } from "@/integrations/osm/normalize";
import { OSMIUM_ATTRACTION_FILTERS, isTouristAttraction, normalizeOsmAttraction } from "@/integrations/osm/attractions";
import { TOURISM } from "@/integrations/osm/overpass";
import { ingestAccommodations } from "@/modules/accommodations/ingest";
import { ingestAttractions } from "@/modules/attractions/ingest";
import { cellId } from "@/modules/collection/cells";
import { refreshMedia } from "@/modules/collection/collect";

const MAX_DB_BYTES = 420 * 1024 * 1024; // folga sob os 500 MB do plano grátis
const WORKERS = 10; // o banco fica em São Paulo e o GitHub nos EUA: ~150 ms por pedido, então paralelizar compensa
const RECHECK_DAYS = 25; // lugar sem mudança só regrava a data de consulta uma vez por mês (evita reescrever o banco toda semana)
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
  // Um elemento do OSM só pode ser de um tipo (ex.: hotel em casarão histórico fica como hospedagem).
  const owner = new Map<string, "accommodation" | "attraction">();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("source_records").select("external_id, accommodation_id, attraction_id")
      .eq("integration_id", "osm").order("id").range(from, from + 999);
    if (error) throw error;
    for (const k of data ?? []) if (k.accommodation_id || k.attraction_id) owner.set(k.external_id, k.accommodation_id ? "accommodation" : "attraction");
    if (!data || data.length < 1000) break;
  }

  for (const kind of ["accommodation", "attraction"] as const) {
    if (!(await sizeOk())) { console.error("banco perto do limite do plano grátis: varredura interrompida"); process.exitCode = 1; break; }
    const records = [];
    const seen = new Set<string>();
    let otherKind = 0;
    for await (const el of elements(kind === "accommodation" ? accPath : attPath)) {
      const r = kind === "accommodation" ? normalizeOsm(el) : isTouristAttraction(el.tags ?? {}) ? normalizeOsmAttraction(el) : null;
      if (!r || seen.has(r.externalId)) continue; // o osmium pode exportar o mesmo elemento duas vezes
      seen.add(r.externalId);
      const o = owner.get(r.externalId);
      if (o && o !== kind) { otherKind++; continue; }
      owner.set(r.externalId, kind);
      records.push(r);
    }
    if (otherKind) console.log(`${kind}: ${otherKind} já cadastrados como o outro tipo (ignorados)`);
    // Vizinhos no mesmo lote: a deduplicação compara com o que já foi gravado.
    records.sort((a, b) => cellId(a.lat, a.lng).localeCompare(cellId(b.lat, b.lng)));
    for (const r of records as { lat: number; lng: number }[]) cells.add(cellId(r.lat, r.lng));

    // Só grava o que é novo ou mudou; o resto no máximo renova a data de consulta.
    const placeCol = kind === "accommodation" ? "accommodation_id" : "attraction_id";
    const known = new Map<string, { id: string; place: string; raw: OverpassElement; checked: string }>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("source_records").select(`id, external_id, raw, last_checked_at, ${placeCol}`)
        .eq("integration_id", "osm").not(placeCol, "is", null).order("id").range(from, from + 999);
      if (error) throw error;
      for (const k of (data ?? []) as unknown as Record<string, string & OverpassElement>[]) known.set(k.external_id, { id: k.id, place: k[placeCol], raw: k.raw as unknown as OverpassElement, checked: k.last_checked_at });
      if (!data || data.length < 1000) break;
    }
    const stale = Date.now() - RECHECK_DAYS * 86_400_000;
    const touch: { id: string; place: string }[] = [];
    const changed = (records as { externalId: string; raw: OverpassElement }[]).filter((r) => {
      const k = known.get(r.externalId);
      if (!k || !sameOsmData(k.raw, r.raw)) return true;
      if (new Date(k.checked).getTime() < stale) touch.push(k);
      return false;
    });
    console.log(`${kind}: ${records.length} registros, ${changed.length} novos ou alterados, ${touch.length} só com a data renovada`);

    const { data: entry } = await db.from("collection_logs").insert({ integration_id: "osm", status: "running", area: { escopo: "brasil", kind } }).select("id").single();
    const totals: Record<string, number> = {};
    let failed = 0;
    const now = new Date().toISOString();
    await parallel(touch as never[], async (chunk: { id: string; place: string }[]) => {
      await db.from("source_records").update({ last_checked_at: now }).in("id", chunk.map((t) => t.id));
      await db.from(kind === "accommodation" ? "accommodations" : "attractions").update({ last_checked_at: now }).in("id", chunk.map((t) => t.place));
    });
    await parallel(changed as never[], async (chunk) => {
      try {
        const stats = kind === "accommodation" ? await ingestAccommodations(db, chunk) : await ingestAttractions(db, chunk);
        for (const [k, v] of Object.entries(stats)) totals[k] = (totals[k] ?? 0) + v;
      } catch {
        // Um registro ruim não derruba o lote: grava um a um, com uma nova tentativa (banco ocupado).
        for (const record of chunk) {
          let ok = false;
          for (let attempt = 0; attempt < 2 && !ok; attempt++) {
            try {
              const stats = kind === "accommodation" ? await ingestAccommodations(db, [record]) : await ingestAttractions(db, [record]);
              for (const [k, v] of Object.entries(stats)) totals[k] = (totals[k] ?? 0) + v;
              ok = true;
            } catch (e) {
              if (attempt) console.error("registro falhou:", (record as { externalId: string }).externalId, (e as { message?: string }).message ?? e);
              else await new Promise((r) => setTimeout(r, 2000));
            }
          }
          if (!ok) failed++;
        }
      }
    });
    await db.from("collection_logs").update({
      status: failed ? "error" : "ok", records: records.length, finished_at: new Date().toISOString(),
      error: failed ? `${failed} registros não gravados` : null, area: { escopo: "brasil", kind, ...totals, sem_mudanca: records.length - changed.length },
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
