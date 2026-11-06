"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/modules/users/actions";
import { geocode } from "@/modules/geo/geocode";
import { parseCoordinates } from "@/modules/geo/coords";
import { toUf } from "@/integrations/osm/normalize";
import { slugify } from "./dedup";
import { authorizeOwner } from "./owner-auth";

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

  // Usuário já conferido acima: grava com a secret key (a sessão não tem permissão de escrita no catálogo).
  const db = createAdminClient();
  const { data: created, error } = await db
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
    db.from("source_records").insert({ integration_id: "owner", external_id: created.id, accommodation_id: created.id, info_type: "hospedagem" }),
    d.amenities.length
      ? db.from("accommodation_amenities").insert(d.amenities.map((amenity_id) => ({ accommodation_id: created.id, amenity_id })))
      : null,
    d.price
      ? db.from("accommodation_offers").insert({
          accommodation_id: created.id, integration_id: "owner", price: d.price, price_basis: "diaria", conditions: d.conditions ?? null,
        })
      : null,
  ]);
  const failed = results.find((r) => r?.error);
  if (failed?.error) console.error("cadastro parcial", failed.error);

  redirect(`/hospedagem/${created.slug}`);
}

const editable = schema.pick({ phone: true, website: true, description: true, max_guests: true, amenities: true, price: true, conditions: true });

// Responsável (ou admin) atualiza o lugar. Vale direto, como as fotos: a confiança foi conferida ao aprovar o cadastro.
export async function updateListing(_: ActionState, form: FormData): Promise<ActionState> {
  const id = z.uuid().safeParse(form.get("accommodation_id"));
  if (!id.success) return { error: "Cadastro inválido." };
  const user = await authorizeOwner(id.data);
  if (!user) return { error: "Só o responsável pelo cadastro pode editar." };
  const parsed = editable.safeParse({ ...Object.fromEntries(form), amenities: form.getAll("amenities") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;

  const db = createAdminClient();
  const now = new Date().toISOString();
  const [{ data: place }, { data: offer }] = await Promise.all([
    db.from("accommodations").select("description").eq("id", id.data).single(),
    db.from("accommodation_offers").select("id").eq("accommodation_id", id.data).eq("integration_id", "owner").limit(1).maybeSingle(),
  ]);
  const description = d.description ?? null;
  const { error } = await db.from("accommodations").update({
    phone: d.phone ?? null, website: d.website ?? null, description, max_guests: d.max_guests ?? null, last_checked_at: now,
    // Texto novo é do estabelecimento: não pode continuar creditado à Wikipédia.
    ...(description !== place?.description && { description_source: null }),
  }).eq("id", id.data);
  if (error) {
    console.error(error);
    return { error: "Não foi possível salvar. Tente novamente." };
  }

  let removed = db.from("accommodation_amenities").delete().eq("accommodation_id", id.data);
  if (d.amenities.length) removed = removed.not("amenity_id", "in", `(${d.amenities.join(",")})`);
  const results = await Promise.all([
    removed,
    d.amenities.length ? db.from("accommodation_amenities").upsert(d.amenities.map((amenity_id) => ({ accommodation_id: id.data, amenity_id })), { ignoreDuplicates: true }) : null,
    d.price == null
      ? offer && db.from("accommodation_offers").delete().eq("id", offer.id)
      : offer
        ? db.from("accommodation_offers").update({ price: d.price, conditions: d.conditions ?? null, last_checked_at: now }).eq("id", offer.id)
        : db.from("accommodation_offers").insert({ accommodation_id: id.data, integration_id: "owner", price: d.price, price_basis: "diaria", conditions: d.conditions ?? null }),
  ]);
  const failed = results.find((r) => r?.error);
  if (failed?.error) {
    console.error(failed.error);
    return { error: "Parte das informações não foi salva. Tente novamente." };
  }
  if (user.role === "admin") await db.from("admin_audit").insert({ admin_id: user.id, action: "cadastro_editar", target: id.data });
  refresh();
  return { message: "Informações salvas." };
}
