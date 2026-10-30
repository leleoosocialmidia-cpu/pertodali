import Link from "next/link";
import { AuthCard, AuthForm, Field } from "@/components/AuthForm";
import { signUp } from "@/lib/auth/actions";

export const metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <AuthCard title="Criar conta">
      <AuthForm action={signUp} submitLabel="Criar conta">
        <Field label="Nome" name="display_name" autoComplete="name" maxLength={80} required />
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Senha (mín. 8 caracteres)" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="lgpd" required className="mt-1" />
          <span>
            Li e aceito a{" "}
            <Link href="/privacidade" className="text-emerald-700 underline dark:text-emerald-400">Política de Privacidade</Link>.
          </span>
        </label>
      </AuthForm>
      <p className="mt-6 text-sm">
        Já tem conta? <Link href="/entrar" className="text-emerald-700 underline dark:text-emerald-400">Entrar</Link>
      </p>
    </AuthCard>
  );
}
