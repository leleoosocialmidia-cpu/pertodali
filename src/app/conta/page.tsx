import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/user";
import { signOut } from "@/lib/auth/actions";

export const metadata = { title: "Minha conta" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold">Minha conta</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta");

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
        <dt className="text-zinc-500">Nome</dt>
        <dd>{user.displayName ?? "—"}</dd>
        <dt className="text-zinc-500">E-mail</dt>
        <dd>{user.email}</dd>
      </dl>
      <p className="text-sm text-zinc-500">Favoritos, listas, histórico e alertas chegam nas próximas fases.</p>
      <form action={signOut}>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Sair
        </button>
      </form>
    </div>
  );
}
