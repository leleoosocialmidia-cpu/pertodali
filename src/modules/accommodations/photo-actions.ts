"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/modules/users/actions";
import { imageType, MAX_PHOTOS, MAX_PHOTO_BYTES } from "./photos";

const BUCKET = "listing-photos";

// Dono do cadastro (ou admin). A leitura passa pelo RLS com a sessão do usuário; a gravação usa a service role.
async function authorize(accommodationId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role === "admin") return user;
  const { data } = await (await createClient()).from("accommodations").select("id").eq("id", accommodationId).eq("owner_id", user.id).maybeSingle();
  return data ? user : null;
}

// A primeira foto do estabelecimento vira a capa exibida ao lado do nome em todo o site.
async function syncCover(db: SupabaseClient, accommodationId: string) {
  const { data: first } = await db.from("accommodation_photos").select("url").eq("accommodation_id", accommodationId)
    .order("position").order("created_at").limit(1).maybeSingle();
  await db.from("accommodations").update(first
    ? { photo_url: first.url, photo_author: "Enviada pelo estabelecimento", photo_license: null, photo_page_url: null }
    : { photo_url: null, photo_author: null, photo_license: null, photo_page_url: null },
  ).eq("id", accommodationId);
}

export async function uploadListingPhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const id = z.uuid().safeParse(form.get("accommodation_id"));
  const file = form.get("photo");
  if (!id.success || !(file instanceof File) || !file.size) return { error: "Escolha uma foto." };
  if (form.get("rights") !== "on") return { error: "Confirme que você tem o direito de usar esta foto." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "Foto grande demais (máximo 3 MB)." };
  const user = await authorize(id.data);
  if (!user) return { error: "Só o responsável pelo cadastro pode enviar fotos." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return { error: "Formato não aceito. Use JPG, PNG ou WebP." };

  const db = createAdminClient();
  const { count } = await db.from("accommodation_photos").select("id", { count: "exact", head: true }).eq("accommodation_id", id.data);
  if ((count ?? 0) >= MAX_PHOTOS) return { error: `Limite de ${MAX_PHOTOS} fotos por estabelecimento.` };

  const path = `${id.data}/${randomUUID()}.${type.ext}`;
  const { error: upError } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type.mime, upsert: false });
  if (upError) {
    console.error(upError);
    return { error: "Não foi possível enviar a foto. Tente novamente." };
  }
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("accommodation_photos").insert({
    accommodation_id: id.data, storage_path: path, url, position: count ?? 0, rights_confirmed: true, uploaded_by: user.id,
  });
  if (error) {
    console.error(error);
    await db.storage.from(BUCKET).remove([path]);
    return { error: "Não foi possível salvar a foto. Tente novamente." };
  }
  await syncCover(db, id.data);
  refresh();
  return { message: "Foto enviada." };
}

export async function removeListingPhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const photoId = z.uuid().safeParse(form.get("photo_id"));
  if (!photoId.success) return { error: "Foto inválida." };
  const db = createAdminClient();
  const { data: photo } = await db.from("accommodation_photos").select("accommodation_id, storage_path").eq("id", photoId.data).maybeSingle();
  if (!photo) return { error: "Foto não encontrada." };
  const user = await authorize(photo.accommodation_id);
  if (!user) return { error: "Sem permissão para remover esta foto." };

  const { error } = await db.from("accommodation_photos").delete().eq("id", photoId.data);
  if (error) {
    console.error(error);
    return { error: "Não foi possível remover. Tente novamente." };
  }
  await db.storage.from(BUCKET).remove([photo.storage_path]);
  await syncCover(db, photo.accommodation_id);
  if (user.role === "admin") await db.from("admin_audit").insert({ admin_id: user.id, action: "foto_remover", target: photo.accommodation_id, details: { path: photo.storage_path } });
  refresh();
  return { message: "Foto removida." };
}
