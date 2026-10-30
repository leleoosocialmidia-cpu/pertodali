import Link from "next/link";
import { Suspense } from "react";
import { AuthCard, AuthForm, Field } from "@/components/AuthForm";
import { signIn } from "@/lib/auth/actions";

export const metadata = { title: "Entrar" };

export default function Page({ searchParams }: PageProps<"/entrar">) {
  return (
    <AuthCard title="Entrar">
      <AuthForm action={signIn} submitLabel="Entrar">
        <Suspense>
          <LinkError searchParams={searchParams} />
        </Suspense>
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
      </AuthForm>
      <p className="mt-6 flex justify-between text-sm">
        <Link href="/cadastro" className="text-emerald-700 underline dark:text-emerald-400">Criar conta</Link>
        <Link href="/recuperar-senha" className="text-emerald-700 underline dark:text-emerald-400">Esqueci a senha</Link>
      </p>
    </AuthCard>
  );
}

async function LinkError({ searchParams }: Pick<PageProps<"/entrar">, "searchParams">) {
  const { next, erro } = await searchParams;
  return (
    <>
      <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
      {erro === "link" && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          Link inválido ou expirado. Solicite um novo.
        </p>
      )}
    </>
  );
}
