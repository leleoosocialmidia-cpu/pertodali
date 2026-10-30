"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { safeNext } from "./safe-next";

export type FormState = { error?: string; message?: string };

const email = z.email("E-mail inválido.");
const password = z.string().min(8, "A senha precisa ter ao menos 8 caracteres.").max(72);

function firstError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Dados inválidos.";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1, "Informe a senha.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "E-mail ou senha incorretos." };

  redirect(safeNext(form.get("next")));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ email, password, display_name: z.string().trim().min(1, "Informe seu nome.").max(80) })
    .safeParse({ email: form.get("email"), password: form.get("password"), display_name: form.get("display_name") });
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (form.get("lgpd") !== "on") return { error: "É preciso aceitar a Política de Privacidade." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.display_name },
      emailRedirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/conta`,
    },
  });
  if (error) return { error: "Não foi possível criar a conta. Tente outro e-mail ou mais tarde." };

  // Com confirmação de e-mail ligada (produção) não há sessão até o clique no link.
  if (!data.session) return { message: "Enviamos um link de confirmação para o seu e-mail." };
  redirect("/conta");
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  if (!env.NEXT_PUBLIC_EMAIL_ENABLED) return { error: "Recuperação de senha indisponível durante a fase de testes." };
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: firstError(parsed.error) };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/conta/nova-senha`,
  });
  // Mesma resposta exista ou não a conta, para não revelar e-mails cadastrados.
  return { message: "Se o e-mail estiver cadastrado, você receberá um link para criar nova senha." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { error: firstError(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { error: "Não foi possível alterar a senha. Abra o link do e-mail novamente." };

  redirect("/conta");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
