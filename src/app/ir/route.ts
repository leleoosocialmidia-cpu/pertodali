import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { affiliateUrl, isBot } from "@/modules/monetization/links";

// Saída rastreada: /ir?t=oferta|afiliado|patrocinado&id=…[&f=integração].
// O destino sempre vem do banco (nunca da URL), então não há redirecionamento aberto.
const query = z.object({
  t: z.enum(["oferta", "afiliado", "patrocinado"]),
  id: z.uuid(),
  f: z.string().regex(/^[a-z_]+$/).optional(),
});

type Click = { kind: string; integration_id?: string; accommodation_id?: string; attraction_id?: string; sponsorship_id?: string };

export async function GET(request: NextRequest) {
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return new NextResponse("Link inválido.", { status: 400 });
  const { t, id, f } = parsed.data;
  const db = createAdminClient();

  let target: string | null = null;
  let click: Click | null = null;

  if (t === "oferta") {
    const { data } = await db.from("accommodation_offers").select("url, accommodation_id, integration_id").eq("id", id).maybeSingle();
    // Cadastro pendente, rejeitado ou mesclado não manda ninguém para fora (o link do dono ainda não foi analisado).
    const { data: place } = data
      ? await db.from("accommodations").select("id").eq("id", data.accommodation_id).eq("moderation", "publicado").is("merged_into", null).maybeSingle()
      : { data: null };
    if (place && data?.url && /^https?:\/\//.test(data.url)) {
      target = data.url;
      click = { kind: t, integration_id: data.integration_id, accommodation_id: data.accommodation_id };
    }
  } else if (t === "afiliado" && f) {
    const [{ data: integration }, { data: place }] = await Promise.all([
      db.from("integrations").select("link_template").eq("id", f).eq("kind", "affiliate_link").eq("enabled", true).maybeSingle(),
      db.from("accommodations").select("name, city").eq("id", id).eq("moderation", "publicado").is("merged_into", null).maybeSingle(),
    ]);
    if (integration?.link_template && place) {
      target = affiliateUrl(integration.link_template, place);
      click = { kind: t, integration_id: f, accommodation_id: id };
    }
  } else if (t === "patrocinado") {
    const now = new Date().toISOString();
    const { data } = await db.from("sponsorships")
      .select("accommodation_id, attraction_id, accommodations(slug), attractions(slug)")
      .eq("id", id).eq("active", true).lte("starts_at", now).gt("ends_at", now).maybeSingle();
    const acc = data?.accommodations as unknown as { slug: string } | null;
    const att = data?.attractions as unknown as { slug: string } | null;
    if (acc || att) {
      target = new URL(acc ? `/hospedagem/${acc.slug}` : `/atracao/${att!.slug}`, request.nextUrl).toString();
      click = { kind: t, sponsorship_id: id, accommodation_id: data!.accommodation_id ?? undefined, attraction_id: data!.attraction_id ?? undefined };
    }
  }

  if (!target || !click) return new NextResponse("Link indisponível.", { status: 404 });

  // Robôs e cliques repetidos em sequência não contam (o redirecionamento acontece mesmo assim).
  const counted = !isBot(request.headers.get("user-agent")) && rateLimit(`ir:${clientIp(request.headers)}:${t}:${id}`, 1, 60_000);
  if (counted) {
    after(async () => {
      const { error } = await db.from("outbound_clicks").insert(click);
      if (error) console.error("clique não registrado", error);
    });
  }
  const res = NextResponse.redirect(target, 302);
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
