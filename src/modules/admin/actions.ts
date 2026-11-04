"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/modules/users/actions";
import { isHttpsUrl } from "@/modules/monetization/links";
import { requireAdmin } from "./guard";

const uuid = z.uuid();

type Admin = Awaited<ReturnType<typeof requireAdmin>>;

async function audit({ db, adminId }: Admin, action: string, target: string, details: Record<string, unknown> = {}) {
  const { error } = await db.from("admin_audit").insert({ admin_id: adminId, action, target, details });
  if (error) console.error(error);
}

function done(message: string, error?: { message: string } | null): ActionState {
  if (error) {
    console.error(error);
    return { error: "Não foi possível concluir. Tente novamente." };
  }
  refresh();
  return { message };
}

export async function setModeration(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const id = uuid.parse(form.get("id"));
  const moderation = z.enum(["publicado", "rejeitado", "pendente"]).parse(form.get("moderation"));
  const { error } = await db.from("accommodations").update({ moderation }).eq("id", id);
  if (!error) await audit(admin, "moderacao", id, { moderation });
  return done(moderation === "publicado" ? "Publicado." : moderation === "rejeitado" ? "Rejeitado." : "Voltou para pendente.", error);
}

export async function reviewClaim(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const approve = z.enum(["aprovar", "recusar"]).parse(form.get("decision")) === "aprovar";
  const note = approve ? null : z.string().trim().min(3).max(200).parse(form.get("reason"));
  const { error } = await admin.db.rpc("review_listing_claim", { p_claim: id, p_approve: approve, p_note: note });
  if (!error) await audit(admin, approve ? "reivindicacao_aprovar" : "reivindicacao_recusar", id, { note });
  return done(approve ? "Aprovado: o lugar agora é do responsável." : "Pedido recusado.", error);
}

export async function reviewDuplicate(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db, adminId } = admin;
  const id = z.coerce.number().int().positive().parse(form.get("id"));
  const decision = z.enum(["merge", "reject", "unmerge"]).parse(form.get("decision"));

  if (decision === "reject") {
    const { error } = await db.from("duplicate_candidates")
      .update({ status: "rejected", reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", id).eq("status", "pending");
    if (!error) await audit(admin, "duplicidade_separar", String(id));
    return done("Mantidos como estabelecimentos diferentes.", error);
  }
  if (decision === "unmerge") {
    const { error } = await db.rpc("unmerge_duplicate", { p_candidate: id, p_admin: adminId });
    if (!error) await audit(admin, "duplicidade_desfazer", String(id));
    return done("Agrupamento desfeito; o par voltou para a fila.", error);
  }
  const keep = uuid.parse(form.get("keep"));
  const { error } = await db.rpc("merge_duplicate", { p_candidate: id, p_keep: keep, p_admin: adminId });
  if (!error) await audit(admin, "duplicidade_agrupar", String(id), { keep });
  return done("Agrupados. O registro duplicado saiu das buscas.", error);
}

export async function toggleIntegration(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const id = z.string().regex(/^[a-z_]+$/).parse(form.get("id"));
  const enabled = form.get("enabled") === "true";
  const { data: integration } = await db.from("integrations").select("kind, requires_credentials, link_template").eq("id", id).single();
  // Afiliado só liga com o modelo de link do programa; outras fontes com credenciais ainda não têm implementação.
  if (enabled && integration?.kind === "affiliate_link" && !integration.link_template) return { error: "Cadastre antes o modelo de link fornecido pelo programa de afiliados (Monetização)." };
  if (enabled && integration?.kind !== "affiliate_link" && integration?.requires_credentials) return { error: "Esta fonte depende de credenciais e de implementação que ainda não existem." };
  const { error } = await db.from("integrations").update({ enabled }).eq("id", id);
  if (!error) await audit(admin, enabled ? "fonte_ligar" : "fonte_desligar", id);
  return done(enabled ? "Fonte ligada." : "Fonte desligada: deixa de ser consultada nas próximas coletas.", error);
}

export async function retryCell(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const cell = z.string().regex(/^-?\d+(\.\d+)?_-?\d+(\.\d+)?$/).parse(form.get("cell"));
  const kind = z.enum(["accommodation", "attraction"]).parse(form.get("kind"));
  // Apagar a célula zera as tentativas; ela é coletada de novo na próxima busca na área.
  const { error } = await db.from("collection_cells").delete().eq("cell", cell).eq("kind", kind);
  if (!error) await audit(admin, "coleta_repetir", `${kind}:${cell}`);
  return done("A área será coletada de novo na próxima busca nela.", error);
}

export async function removeReview(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const id = uuid.parse(form.get("id"));
  const reason = z.string().trim().min(3, "Informe o motivo.").max(200).safeParse(form.get("reason"));
  if (!reason.success) return { error: reason.error.issues[0].message };
  const { data: review } = await db.from("reviews").select("user_id, rating, comment").eq("id", id).single();
  const { error } = await db.from("reviews").delete().eq("id", id);
  if (!error) await audit(admin, "avaliacao_remover", id, { reason: reason.data, ...review });
  return done("Avaliação removida; a nota do lugar foi recalculada.", error);
}

export async function setRole(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db, adminId } = admin;
  const id = uuid.parse(form.get("id"));
  const role = z.enum(["user", "admin"]).parse(form.get("role"));
  if (id === adminId) return { error: "Você não pode mudar o próprio papel." };
  const { error } = await db.from("profiles").update({ role }).eq("id", id);
  if (!error) await audit(admin, "papel", id, { role });
  return done(role === "admin" ? "Agora é administrador." : "Agora é usuário comum.", error);
}

// Libera ou encerra o Premium (fase de testes: sem pagamento online).
export async function setPremium(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const days = z.coerce.number().int().min(0).max(366).parse(form.get("days"));
  const until = days ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await admin.db.from("profiles").update({ premium_until: until }).eq("id", id);
  if (!error) await audit(admin, "premium", id, { days, until });
  return done(days ? `Premium liberado por ${days} dias.` : "Premium encerrado.", error);
}

export async function setLinkTemplate(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const id = z.string().regex(/^[a-z_]+$/).parse(form.get("id"));
  const raw = String(form.get("template") ?? "").trim();
  if (raw && (!isHttpsUrl(raw.replace(/\{(busca|nome|cidade)\}/g, "x")) || raw.length > 500)) return { error: "O modelo deve ser um endereço https:// válido." };
  // Apagar o modelo desliga o afiliado, para não exibir link quebrado.
  const { error } = await db.from("integrations").update(raw ? { link_template: raw } : { link_template: null, enabled: false })
    .eq("id", id).eq("kind", "affiliate_link");
  if (!error) await audit(admin, "afiliado_modelo", id, { template: raw || null });
  return done(raw ? "Modelo salvo. Ligue a fonte em Fontes e coletas para exibir os links." : "Modelo removido e afiliado desligado.", error);
}

const sponsorship = z.object({
  kind: z.enum(["hospedagem", "atracao"]),
  slug: z.string().trim().min(1, "Informe o endereço (slug) do lugar.").max(200),
  days: z.coerce.number().int().min(1).max(365),
  amount: z.preprocess((v) => (v === "" ? 0 : v), z.coerce.number().min(0).max(1_000_000)),
  notes: z.string().trim().max(500).optional(),
});

export async function createSponsorship(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db, adminId } = admin;
  const parsed = sponsorship.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;
  const slug = d.slug.replace(/^.*\/(hospedagem|atracao)\//, "");
  const table = d.kind === "hospedagem" ? "accommodations" : "attractions";
  const { data: place } = await db.from(table).select("id, name").eq("slug", slug).is("merged_into", null).maybeSingle();
  if (!place) return { error: "Lugar não encontrado. Cole o endereço da página dele." };
  const ends = new Date(Date.now() + d.days * 86_400_000).toISOString();
  const { data, error } = await db.from("sponsorships").insert({
    [d.kind === "hospedagem" ? "accommodation_id" : "attraction_id"]: place.id, ends_at: ends, amount: d.amount, notes: d.notes || null, created_by: adminId,
  }).select("id").single();
  if (!error) await audit(admin, "patrocinio_criar", data.id, { place: place.name, days: d.days, amount: d.amount });
  return done(`Destaque criado para “${place.name}” por ${d.days} dia(s).`, error);
}

export async function endSponsorship(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { db } = admin;
  const id = uuid.parse(form.get("id"));
  const { error } = await db.from("sponsorships").update({ active: false }).eq("id", id);
  if (!error) await audit(admin, "patrocinio_encerrar", id);
  return done("Destaque encerrado.", error);
}
