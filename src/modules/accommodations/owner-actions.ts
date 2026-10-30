"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { geocode } from "@/modules/geo/geocode";
import { parseCoordinates } from "@/modules/geo/coords";
import { toUf } from "@/integrations/osm/normalize";
import { slugify } from "./dedup";

export type ListingState = { error?: string };

const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v === null ? undefined : v), schema.optional());

const schema = z.object({
  name: z.string().trim().min(3, "Informe o nome do estabelecimento.").max(120),
  type_id: z.string().regex(/^[a-z_]+$/),
  address: z.string().trim().min(5, "Informe o endereço.").max(200),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  state: z.string().trim().transform((s, ctx) => toUf(s) ?? (ctx.addIssue({ code: "custom", message: "UF inválida." }), z.NEVER)),
  coords: optional(z.string().max(60)),
  phone: optional(z.string().trim().max(30)),
  website: optional(z.url({ protocol: /^https?$/, message: "Site deve começar com http:// ou https://" })),
  description: optional(z.string().trim().max(2000)),
  max_guests: optional(z.coerce.number().int().min(1).max(500)),
  amenities: z.array(z.string().regex(/^[a-z_]+$/)).max(20),
  price: optional(z.coerce.number().min(1).max(100_000)),
  conditions: optional(z.string().trim().max(500)),
});

export async function createListing(_: ListingState, form: FormData): Promise<ListingState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect("/entrar?next=/anunciar");

  const parsed = schema.safeParse({ ...Object.fromEntries(form), amenities: form.getAll("amenities") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;

  let point = d.coords ? parseCoordinates(d.coords) : null;
  if (d.coords && !point) return { error: "Coordenadas inválidas. Use o formato -23.55, -46.63." };
  if (!point) {
    try {
      point = (await geocode(`${d.address}, ${d.city}, ${d.state}`))[0] ?? (await geocode(`${d.city}, ${d.state}`))[0] ?? null;
    } catch {
      return { error: "Serviço de endereços indisponível. Informe as coordenadas do local." };
    }
    if (!point) return { error: "Endereço não encontrado no mapa. Confira ou informe as coordenadas." };
  }

  const { data: created, error } = await supabase
    .from("accommodations")
    .insert({
      slug: `${slugify(d.name)}-${randomBytes(3).toString("hex")}`,
      name: d.name, type_id: d.type_id, address: d.address, city: d.city, state: d.state,
      location: `SRID=4326;POINT(${point.lng} ${point.lat})`,
      phone: d.phone ?? null, website: d.website ?? null, description: d.description ?? null, max_guests: d.max_guests ?? null,
      owner_id: userId, moderation: "pendente",
    })
    .select("id, slug")
    .single();
  if (error) {
    console.error("cadastro falhou", error);
    return { error: "Não foi possível salvar. Tente novamente." };
  }

  const results = await Promise.all([
    supabase.from("source_records").insert({ integration_id: "owner", external_id: created.id, accommodation_id: created.id, info_type: "hospedagem" }),
    d.amenities.length
      ? supabase.from("accommodation_amenities").insert(d.amenities.map((amenity_id) => ({ accommodation_id: created.id, amenity_id })))
      : null,
    d.price
      ? supabase.from("accommodation_offers").insert({
          accommodation_id: created.id, integration_id: "owner", price: d.price, price_basis: "diaria", conditions: d.conditions ?? null,
        })
      : null,
  ]);
  const failed = results.find((r) => r?.error);
  if (failed?.error) console.error("cadastro parcial", failed.error);

  redirect(`/hospedagem/${created.slug}`);
}
