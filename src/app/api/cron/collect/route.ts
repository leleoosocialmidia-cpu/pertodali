import { NextResponse, type NextRequest } from "next/server";
import { parseCoordinates } from "@/modules/geo/coords";
import { collectAccommodations } from "@/modules/collection/collect";

// Coleta manual/agendada: GET /api/cron/collect?at=lat,lng&r=25&cells=4
// Protegida por CRON_SECRET (cabeçalho Authorization: Bearer <segredo>), como no Vercel Cron.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const center = parseCoordinates(params.get("at") ?? "");
  const radius = Math.min(Number(params.get("r") ?? 25), 100);
  const cells = Math.min(Number(params.get("cells") ?? 4), 20);
  if (!center || !(radius > 0) || !(cells > 0)) {
    return NextResponse.json({ error: "parâmetros: at=lat,lng&r=km&cells=n" }, { status: 400 });
  }

  return NextResponse.json({ results: await collectAccommodations(center, radius, cells) });
}
