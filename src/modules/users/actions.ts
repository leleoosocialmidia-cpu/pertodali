"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/auth/safe-next";
import { buildItinerary, itineraryParams } from "@/modules/itinerary/build";
import { getCurrentUser } from "@/lib/auth/user";
import { FREE, maxDays } from "@/modules/plans/limits";

export type ActionState = { error?: string; message?: string };

const uuid = z.uuid();
const kind = z.enum(["accommodation", "attraction"]);
const column = (k: "accommodation" | "attraction") => (k === "accommodation" ? "accommodation_id" : "attraction_id");

// Exige login; sem sessão, manda para o login e volta para a página de origem.
async function requireUser(form?: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect(`/entrar?next=${encodeURIComponent(safeNext(form?.get("back"), "/conta"))}`);
  return { supabase, userId: id as string };
}

function fail(error: unknown, message = "Não foi possível salvar. Tente novamente."): ActionState {
  console.error(error);
  return { error: message };
}

export async function toggleFavorite(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser(form);
  const k = kind.parse(form.get("kind"));
  const id = uuid.parse(form.get("id"));
  const { data: existing } = await supabase.from("favorites").select("user_id").eq("user_id", userId).eq(column(k), id).maybeSingle();
  const { error } = existing
    ? await supabase.from("favorites").delete().eq("user_id", userId).eq(column(k), id)
    : await supabase.from("favorites").insert({ user_id: userId, [column(k)]: id });
  if (error) return fail(error);
  refresh();
  return { message: existing ? "Removido dos favoritos." : "Salvo nos favoritos." };
}

export async function addToList(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser(form);
  const k = kind.parse(form.get("kind"));
  const id = uuid.parse(form.get("id"));
  let listId = form.get("list_id")?.toString() || "";
  const newName = z.string().trim().max(80).parse(form.get("new_list") ?? "");

  if (!listId || listId === "nova") {
    if (!newName) return { error: "Dê um nome para a nova lista." };
    const { data, error } = await supabase.from("travel_lists").insert({ name: newName }).select("id").single();
    if (error) return fail(error);
    listId = data.id;
  }
  const { error } = await supabase.from("travel_list_items").insert({ list_id: uuid.parse(listId), [column(k)]: id });
  if (error?.code === "23505") return { message: "Já estava nessa lista." };
  if (error) return fail(error);
  refresh();
  return { message: "Adicionado à lista." };
}

export async function removeListItem(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("travel_list_items").delete().eq("id", z.coerce.number().int().parse(form.get("item_id")));
  refresh();
}

export async function deleteList(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("travel_lists").delete().eq("id", uuid.parse(form.get("list_id")));
  refresh();
}

export async function setAlert(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser(form);
  const id = uuid.parse(form.get("id"));
  const target = z.preprocess((v) => (v === "" ? null : v), z.coerce.number().positive().max(100_000).nullable()).safeParse(form.get("target"));
  if (!target.success) return { error: "Preço-alvo inválido." };
  const { error } = await supabase.from("alerts").upsert({ accommodation_id: id, target_price: target.data, active: true }, { onConflict: "user_id,accommodation_id" });
  if (error) return fail(error);
  refresh();
  return { message: target.data ? `Avisaremos quando a diária chegar a R$ ${target.data} ou menos.` : "Avisaremos quando o preço mudar." };
}

export async function removeAlert(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("alerts").delete().eq("id", uuid.parse(form.get("alert_id")));
  refresh();
}

export async function saveReview(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser(form);
  const parsed = z.object({
    kind, id: uuid,
    rating: z.coerce.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5),
    comment: z.string().trim().max(1000, "Comentário com até 1000 caracteres.").optional(),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { kind: k, id, rating, comment } = parsed.data;
  const col = column(k);
  const { data: existing } = await supabase.from("reviews").select("id").eq("user_id", userId).eq(col, id).maybeSingle();
  const { error } = existing
    ? await supabase.from("reviews").update({ rating, comment: comment || null }).eq("id", existing.id)
    : await supabase.from("reviews").insert({ [col]: id, rating, comment: comment || null });
  if (error) return fail(error);
  refresh();
  return { message: "Avaliação publicada. Obrigado!" };
}

export async function deleteReview(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("reviews").delete().eq("id", uuid.parse(form.get("review_id")));
  refresh();
}

export async function saveItinerary(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser(form);
  const name = z.string().trim().min(1).max(120).safeParse(form.get("name"));
  const query = z.string().max(4000).parse(form.get("query"));
  const params = new URLSearchParams(query);
  const p = itineraryParams.safeParse(Object.fromEntries([...params.keys()].map((k) => [k, params.getAll(k).length > 1 ? params.getAll(k) : params.get(k)])));
  if (!name.success || !p.success) return { error: "Roteiro inválido." };
  const premium = !!(await getCurrentUser())?.premium;
  if (!premium) {
    const { count } = await supabase.from("itineraries").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= FREE.savedItineraries) return { error: `O plano grátis guarda até ${FREE.savedItineraries} roteiros. Apague um em Minha conta ou conheça o Premium.` };
  }

  // Guarda as paradas do momento: os dados da região podem mudar depois.
  const { plan } = await buildItinerary({ ...p.data, dias: Math.min(p.data.dias, maxDays(premium)) });
  const snapshot = plan.days.map((d) => ({ day: d.day, totalKm: d.totalKm, stops: d.stops.map((s) => ({ slug: s.place.slug, name: s.place.name, arrive: s.arrive, leave: s.leave })) }));
  const { error } = await supabase.from("itineraries").insert({ name: name.data, query, snapshot });
  if (error) return fail(error);
  return { message: "Roteiro salvo na sua conta." };
}

export async function deleteItinerary(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("itineraries").delete().eq("id", uuid.parse(form.get("itinerary_id")));
  refresh();
}

export async function saveComparison(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser(form);
  const parsed = z.object({ name: z.string().trim().min(1).max(120), ids: z.array(uuid).min(2).max(4) })
    .safeParse({ name: form.get("name"), ids: form.getAll("ids") });
  if (!parsed.success) return { error: "Escolha de 2 a 4 hospedagens e dê um nome." };
  const { error } = await supabase.from("saved_comparisons").insert({ name: parsed.data.name, accommodation_ids: parsed.data.ids });
  if (error) return fail(error);
  return { message: "Comparação salva." };
}

export async function deleteComparison(form: FormData) {
  const { supabase } = await requireUser(form);
  await supabase.from("saved_comparisons").delete().eq("id", uuid.parse(form.get("comparison_id")));
  refresh();
}

export async function markNotificationsRead() {
  const { supabase, userId } = await requireUser();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  refresh();
}

export async function clearHistory() {
  const { supabase, userId } = await requireUser();
  await supabase.from("searches").delete().eq("user_id", userId);
  refresh();
}

export async function updateProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = z.object({
    display_name: z.string().trim().min(1, "Informe seu nome.").max(80),
    raio: z.coerce.number().int().min(1).max(500),
    tipos: z.array(z.string().regex(/^[a-z_]+$/)).max(20),
    comodidades: z.array(z.string().regex(/^[a-z_]+$/)).max(20),
  }).safeParse({ display_name: form.get("display_name"), raio: form.get("raio"), tipos: form.getAll("tipos"), comodidades: form.getAll("comodidades") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { display_name, ...preferences } = parsed.data;
  const { error } = await supabase.from("profiles").update({ display_name, preferences }).eq("id", userId);
  if (error) return fail(error);
  refresh();
  return { message: "Perfil atualizado." };
}

// LGPD: exclusão definitiva da conta e de tudo que pertence a ela (cascata no banco).
export async function deleteAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  if (form.get("confirm") !== "EXCLUIR") return { error: 'Digite EXCLUIR para confirmar.' };
  // Cadastros de estabelecimento não são apagados: perdem o dono e ficam para moderação.
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return fail(error, "Não foi possível excluir a conta agora. Tente mais tarde.");
  await supabase.auth.signOut();
  redirect("/?conta=excluida");
}
