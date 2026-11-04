import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// LGPD (portabilidade): todos os dados da conta em JSON, lidos com as permissões do próprio usuário.
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const tables = ["profiles", "favorites", "travel_lists", "travel_list_items", "searches", "itineraries", "saved_comparisons", "alerts", "notifications", "reviews", "assistant_uses", "listing_claims"] as const;
  const result: Record<string, unknown> = { exportado_em: new Date().toISOString(), email: auth.claims.email };
  for (const t of tables) result[t] = (await supabase.from(t).select("*")).data ?? [];
  result.estabelecimentos_cadastrados = (await supabase.from("accommodations").select("*").eq("owner_id", userId)).data ?? [];

  return new NextResponse(JSON.stringify(result, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="pertodali-meus-dados.json"' },
  });
}
