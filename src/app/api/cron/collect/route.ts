import { NextResponse, type NextRequest } from "next/server";
import { parseCoordinates } from "@/modules/geo/coords";
import { collectRegion, collectStale, refreshMedia, type Kind, type CollectResult } from "@/modules/collection/collect";
import { createAdminClient } from "@/lib/supabase/admin";

// Coletas e coletor podem levar minutos (Overpass + Wikidata); limite do plano Hobby da Vercel.
export const maxDuration = 300;

// GET /api/cron/collect                       → tarefa diária: retenção de dados + recoleta das áreas mais antigas + fotos e textos
// GET /api/cron/collect?at=lat,lng&r=25&cells=4&tipo=hospedagens|atracoes|todos → coleta manual de uma região
// Protegida por CRON_SECRET (cabeçalho Authorization: Bearer <segredo>, enviado pelo Vercel Cron).
export async function GET(request: NextRequest) {
  const started = Date.now();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const cells = Math.min(Number(params.get("cells") ?? 2), 20);
  const tipo = params.get("tipo") ?? "todos";
  const kinds: Kind[] = tipo === "hospedagens" ? ["accommodation"] : tipo === "atracoes" ? ["attraction"] : ["accommodation", "attraction"];
  if (!(cells > 0)) return NextResponse.json({ error: "cells inválido" }, { status: 400 });

  const at = params.get("at");
  if (at === null) {
    const { data: retention, error } = await createAdminClient().rpc("run_retention");
    if (error) console.error("retenção falhou", error);
    const results: CollectResult[] = [];
    for (const kind of kinds) results.push(...(await collectStale(kind, cells).catch((e) => (console.error(e), []))));
    // Atrações primeiro (rendem mais fotos) até 150 s; hospedagens até 250 s; a função tem 300 s.
    for (const kind of [...kinds].reverse()) await refreshMedia(createAdminClient(), kind, started + (kind === "attraction" ? 150_000 : 250_000));
    return NextResponse.json({ retention, results });
  }

  const center = parseCoordinates(at);
  const radius = Math.min(Number(params.get("r") ?? 25), 100);
  if (!center || !(radius > 0)) return NextResponse.json({ error: "parâmetros: at=lat,lng&r=km&cells=n" }, { status: 400 });
  const results: CollectResult[] = [];
  for (const kind of kinds) results.push(...(await collectRegion(center, radius, kind, cells)));
  return NextResponse.json({ results });
}
