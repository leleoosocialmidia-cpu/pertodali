import { NextResponse, type NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseCoordinates } from "@/modules/geo/coords";
import { roadDistance } from "@/modules/geo/road";

// GET /api/geo/road?from=lat,lng&to=lat,lng
export async function GET(request: NextRequest) {
  const from = parseCoordinates(request.nextUrl.searchParams.get("from") ?? "");
  const to = parseCoordinates(request.nextUrl.searchParams.get("to") ?? "");
  if (!from || !to) return NextResponse.json({ error: "Coordenadas inválidas." }, { status: 400 });

  if (!rateLimit(`road:${clientIp(request.headers)}`, 30, 60_000)) {
    return NextResponse.json({ error: "Muitas consultas seguidas. Aguarde um minuto." }, { status: 429 });
  }

  try {
    const result = await roadDistance(from, to);
    if (!result) return NextResponse.json({ error: "Distância por estrada ainda não disponível (integração sem chave)." }, { status: 503 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("rota falhou", error);
    return NextResponse.json({ error: "Não foi possível calcular a rota agora." }, { status: 502 });
  }
}
