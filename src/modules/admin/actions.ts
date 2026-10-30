"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/modules/users/actions";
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
  const { data: integration } = await db.from("integrations").select("requires_credentials").eq("id", id).single();
  // Nenhuma integração com credenciais tem implementação ainda: ligar só mostraria uma fonte que não funciona.
  if (enabled && integration?.requires_credentials) return { error: "Esta fonte depende de credenciais e de implementação que ainda não existem." };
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
