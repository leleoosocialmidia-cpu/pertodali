import { NextResponse, after, type NextRequest } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { collectRegion, collectionStatus, secondsPerCell } from "@/modules/collection/collect";

// A coleta segue em segundo plano por até 300 s por chamada (limite da Vercel Hobby).
export const maxDuration = 300;

const params = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  r: z.coerce.number().min(1).max(100),
});

// GET /api/coleta?lat=&lng=&r= → andamento da coleta da região e tempo estimado.
// Se há áreas na fila e nenhuma em andamento, continua a coleta (a fila no banco impede coletas duplicadas).
export async function GET(request: NextRequest) {
  if (!rateLimit(`coleta:${clientIp(request.headers)}`, 30, 60_000)) return NextResponse.json({ error: "muitas consultas" }, { status: 429 });
  const p = params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!p.success) return NextResponse.json({ error: "parâmetros: lat, lng, r" }, { status: 400 });
  const center = { lat: p.data.lat, lng: p.data.lng };
  const [acc, att, perCell] = await Promise.all([
    collectionStatus(center, p.data.r, "accommodation"),
    collectionStatus(center, p.data.r, "attraction"),
    secondsPerCell(),
  ]);
  const total = acc.total + att.total;
  const done = acc.done + att.done;
  const collecting = acc.collecting + att.collecting;
  if (done < total && collecting === 0) {
    after(async () => {
      for (const kind of ["accommodation", "attraction"] as const) {
        await collectRegion(center, p.data.r, kind).catch((e) => console.error(`coleta ${kind} falhou`, e));
      }
    });
  }
  return NextResponse.json(
    { total, done, collecting, failing: acc.failing + att.failing, remainingSeconds: (total - done) * perCell, secondsPerCell: perCell },
    { headers: { "Cache-Control": "no-store" } },
  );
}
