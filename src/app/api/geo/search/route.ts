import { NextResponse, type NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { geocode } from "@/modules/geo/geocode";
import { parseCoordinates } from "@/modules/geo/coords";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 200) {
    return NextResponse.json({ error: "Digite entre 2 e 200 caracteres." }, { status: 400 });
  }

  const point = parseCoordinates(q);
  if (point) return NextResponse.json({ results: [{ label: `Coordenadas ${point.lat}, ${point.lng}`, ...point, kind: "coordenadas", source: "usuario" }] });

  if (!rateLimit(`geo:${clientIp(request.headers)}`, 20, 60_000)) {
    return NextResponse.json({ error: "Muitas buscas seguidas. Aguarde um minuto." }, { status: 429 });
  }

  try {
    return NextResponse.json({ results: await geocode(q) });
  } catch (error) {
    console.error("geocode falhou", error);
    return NextResponse.json({ error: "Serviço de endereços indisponível no momento. Tente coordenadas ou clique no mapa." }, { status: 503 });
  }
}
