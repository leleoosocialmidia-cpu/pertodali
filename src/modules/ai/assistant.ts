import "server-only";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { geocode } from "@/modules/geo/geocode";
import { collectionStatus, collectRegion } from "@/modules/collection/collect";
import { AiUnavailableError, getAiProvider } from "./provider";
import { groundPicks } from "./grounding";
import { INTENT_SYSTEM, intentJsonSchema, nightlyCap, parseIntent, type Catalog, type Intent } from "./intent";
import { redactPersonalData } from "./redact";

export type Pick = {
  id: string; slug: string; name: string; label: string; city: string | null;
  distance_m: number; min_price: number | null; photo_url?: string | null; motivo: string | null;
};

export type AssistantResult =
  | { ok: false; error: string }
  | {
      ok: true;
      intent: Intent;
      center: { lat: number; lng: number; label: string };
      radiusKm: number;
      cap: ReturnType<typeof nightlyCap>;
      summary: string | null;
      notes: string[];
      accommodations: Pick[];
      attractions: Pick[];
      explorarUrl: string;
      roteiroUrl: string;
    };

const DEFAULT_RADIUS = 50;

const EXPLAIN_SCHEMA = {
  type: "object",
  properties: {
    resumo: { type: "string", description: "2 a 3 frases em português explicando a seleção" },
    hospedagens: { type: "array", items: { type: "object", properties: { id: { type: "string" }, motivo: { type: "string" } }, required: ["id", "motivo"] } },
    atracoes: { type: "array", items: { type: "object", properties: { id: { type: "string" }, motivo: { type: "string" } }, required: ["id", "motivo"] } },
  },
  required: ["resumo", "hospedagens", "atracoes"],
};

const EXPLAIN_SYSTEM = `Você recomenda opções de viagem SOMENTE a partir da lista de candidatos fornecida.
Escolha até 5 hospedagens e até 6 atrações usando os ids exatos da lista. Nunca cite lugares, preços, avaliações, horários ou disponibilidade que não estejam nos dados.
Se um preço for null, diga que o preço não foi informado. Motivos curtos (até 20 palavras), em português.`;

type Row = { id: string; slug: string; name: string; city: string | null; distance_m: number; min_price?: number | null; type_id?: string; category_id?: string; has_wiki?: boolean; photo_url?: string | null };

export async function runAssistant(rawRequest: string): Promise<AssistantResult> {
  const ai = getAiProvider();
  if (!ai) return { ok: false, error: "Assistente indisponível: a integração de IA não está configurada." };

  const request = redactPersonalData(rawRequest);
  const supabase = await createClient();
  const [types, amenities, cats] = await Promise.all([
    supabase.from("accommodation_types").select("id, label"),
    supabase.from("amenities").select("id, label"),
    supabase.from("attraction_categories").select("id, label"),
  ]);
  const labels = new Map([...(types.data ?? []), ...(cats.data ?? [])].map((r) => [r.id, r.label]));
  const catalog: Catalog = {
    types: (types.data ?? []).map((t) => t.id),
    amenities: (amenities.data ?? []).map((a) => a.id),
    categories: (cats.data ?? []).map((c) => c.id),
  };

  let intent: Intent;
  try {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    intent = parseIntent(await ai.generateJson({ system: INTENT_SYSTEM(today), prompt: request, schema: intentJsonSchema(catalog) }), catalog);
  } catch (e) {
    console.error("IA (interpretação) falhou", e);
    return { ok: false, error: e instanceof AiUnavailableError && e.message.includes("cota") ? "O limite gratuito da IA foi atingido. Tente mais tarde ou use a busca." : "Não consegui interpretar o pedido agora. Tente de novo ou use a busca." };
  }
  if (!intent.destino) return { ok: false, error: "Para onde você quer ir? Inclua a cidade ou região no pedido." };

  let place;
  try {
    place = (await geocode(intent.destino))[0];
  } catch {
    return { ok: false, error: "O serviço de endereços está indisponível agora. Tente novamente em instantes." };
  }
  if (!place) return { ok: false, error: `Não encontrei "${intent.destino}" no mapa. Tente com o nome da cidade e o estado.` };

  const center = { lat: place.lat, lng: place.lng, label: intent.destino };
  const radiusKm = intent.raio_km ?? DEFAULT_RADIUS;
  const notes: string[] = [];
  const cap = nightlyCap(intent);

  // Busca real; se um filtro zera os resultados, relaxa e avisa (nunca preenche com dados inventados).
  const search = (t: string[] | null, a: string[] | null) =>
    supabase.rpc("accommodations_nearby", { p_lat: center.lat, p_lng: center.lng, p_radius_km: radiusKm, p_types: t, p_amenities: a });
  const wantTypes = intent.tipos_hospedagem.length ? intent.tipos_hospedagem : null;
  const wantAmenities = intent.comodidades.length ? intent.comodidades : null;
  let acc: Row[] = (await search(wantTypes, wantAmenities)).data ?? [];
  if (acc.length < 3 && wantAmenities) {
    // Poucas fontes informam comodidades: completa com as demais, avisando.
    const withAmenities = new Set(acc.map((r) => r.id));
    const others = ((await search(wantTypes, null)).data ?? []).filter((r: Row) => !withAmenities.has(r.id));
    if (others.length) {
      notes.push(`${acc.length ? "Poucas hospedagens na área informam" : "Nenhuma hospedagem na área informa"} ${wantAmenities.map((a) => labels.get(a) ?? a).join(", ")}; incluí outras sem essa informação — confirme as comodidades com o estabelecimento.`);
      acc = [...acc, ...others];
    }
  }
  if (!acc.length && wantTypes) {
    acc = (await search(null, null)).data ?? [];
    if (acc.length) notes.push("Não há hospedagens do tipo pedido na área; mostrando outros tipos.");
  }
  if (cap) {
    notes.push(`Teto considerado: ${cap.value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} por diária${cap.assumption ? ` (${cap.assumption})` : ""}.`);
    const rank = (r: Row) => (r.min_price == null ? 1 : r.min_price <= cap.value ? 0 : 2);
    acc.sort((a, b) => rank(a) - rank(b) || a.distance_m - b.distance_m);
  }
  if (acc.length && acc.every((r) => r.min_price == null)) notes.push("Nenhuma destas hospedagens tem preço informado por fonte autorizada ainda; confira nos links de cada uma.");

  let att: Row[] = (await supabase.rpc("attractions_nearby", { p_lat: center.lat, p_lng: center.lng, p_radius_km: radiusKm })).data ?? [];
  if (intent.categorias_atracao.length) {
    const filtered = att.filter((a) => intent.categorias_atracao.includes(a.category_id!));
    if (filtered.length) att = filtered;
    else if (att.length) notes.push("Não encontrei atrações das categorias pedidas na área; mostrando as mais relevantes.");
  }
  att.sort((a, b) => Number(b.has_wiki ?? 0) + Number(!!b.photo_url) - (Number(a.has_wiki ?? 0) + Number(!!a.photo_url)) || a.distance_m - b.distance_m);

  const [accStatus, attStatus] = await Promise.all([collectionStatus(center, radiusKm, "accommodation"), collectionStatus(center, radiusKm, "attraction")]);
  if (accStatus.done < accStatus.total || attStatus.done < attStatus.total) {
    notes.push("Ainda estamos coletando dados desta região; repita o pedido em alguns minutos para resultados mais completos.");
    after(async () => {
      for (const kind of ["accommodation", "attraction"] as const) await collectRegion(center, radiusKm, kind).catch((e) => console.error(e));
    });
  }

  const accCandidates = acc.slice(0, 12);
  const attCandidates = att.slice(0, 15);
  const toPick = (r: Row, motivo: string | null): Pick => ({
    id: r.id, slug: r.slug, name: r.name, label: labels.get(r.type_id ?? r.category_id ?? "") ?? "", city: r.city,
    distance_m: r.distance_m, min_price: r.min_price ?? null, photo_url: r.photo_url, motivo,
  });

  let summary: string | null = null;
  let accPicks = accCandidates.slice(0, 5).map((r) => toPick(r, null));
  let attPicks = attCandidates.slice(0, 6).map((r) => toPick(r, null));

  if (accCandidates.length || attCandidates.length) {
    try {
      const compact = (rows: Row[]) => rows.map((r) => ({ id: r.id, nome: r.name, tipo: labels.get(r.type_id ?? r.category_id ?? ""), distancia_km: Math.round(r.distance_m / 100) / 10, diaria_brl: r.min_price ?? null }));
      const raw = (await ai.generateJson({
        system: EXPLAIN_SYSTEM,
        prompt: JSON.stringify({ pedido: request, preferencias: intent.preferencias, teto_diaria_brl: cap?.value ?? null, hospedagens: compact(accCandidates), atracoes: compact(attCandidates) }),
        schema: EXPLAIN_SCHEMA,
      })) as { resumo?: string; hospedagens?: { id: string; motivo?: string }[]; atracoes?: { id: string; motivo?: string }[] };

      const byId = new Map([...accCandidates, ...attCandidates].map((r) => [r.id, r]));
      const groundedAcc = groundPicks(raw.hospedagens ?? [], accCandidates).slice(0, 5);
      const groundedAtt = groundPicks(raw.atracoes ?? [], attCandidates).slice(0, 6);
      if (groundedAcc.length) accPicks = groundedAcc.map((p) => toPick(byId.get(p.id)!, p.motivo));
      if (groundedAtt.length) attPicks = groundedAtt.map((p) => toPick(byId.get(p.id)!, p.motivo));
      // O resumo é texto livre: descartado se citar preço (preços só aparecem a partir dos dados).
      summary = raw.resumo && !/R\$/.test(raw.resumo) ? raw.resumo.slice(0, 600) : null;
    } catch (e) {
      console.error("IA (explicação) falhou", e);
      notes.push("A explicação automática não está disponível agora; abaixo, as opções mais próximas que atendem ao pedido.");
    }
  }

  const params = new URLSearchParams({ lat: center.lat.toFixed(5), lng: center.lng.toFixed(5), r: String(radiusKm), label: center.label });
  const explorar = new URLSearchParams(params);
  (wantTypes ?? []).forEach((t) => explorar.append("tipo", t));
  intent.categorias_atracao.forEach((c) => explorar.append("cat", c));
  const roteiro = new URLSearchParams({ lat: params.get("lat")!, lng: params.get("lng")!, label: center.label, dias: String(Math.min((intent.noites ?? 1) + 1, 7)) });
  intent.categorias_atracao.forEach((c) => roteiro.append("cat", c));

  return {
    ok: true, intent, center, radiusKm, cap, summary, notes,
    accommodations: accPicks, attractions: attPicks,
    explorarUrl: `/explorar?${explorar}`, roteiroUrl: `/roteiro?${roteiro}`,
  };
}
