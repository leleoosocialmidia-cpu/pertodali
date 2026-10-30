import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/user";
import { signOut } from "@/lib/auth/actions";

export const metadata = { title: "Minha conta" };

const MODERATION: Record<string, string> = { pendente: "em análise", publicado: "publicado", rejeitado: "não aprovado" };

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
  const supabase = await createClient();
  const { data: listings } = await supabase.from("accommodations").select("slug, name, moderation").eq("owner_id", user.id).order("created_at");

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
        <dt className="text-zinc-500">Nome</dt>
        <dd>{user.displayName ?? "—"}</dd>
        <dt className="text-zinc-500">E-mail</dt>
        <dd>{user.email}</dd>
      </dl>
      <section>
        <h2 className="mb-2 font-semibold">Meus estabelecimentos</h2>
        {listings?.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {listings.map((l) => (
              <li key={l.slug}>
                <Link href={`/hospedagem/${l.slug}`} className="underline">{l.name}</Link>{" "}
                <span className="text-zinc-500">· {MODERATION[l.moderation]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">Nenhum cadastrado.</p>
        )}
        <Link href="/anunciar" className="mt-2 inline-block text-sm text-emerald-700 underline dark:text-emerald-400">Cadastrar estabelecimento</Link>
      </section>
      <p className="text-sm text-zinc-500">Favoritos, listas, histórico e alertas chegam nas próximas fases.</p>
      <form action={signOut}>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Sair
        </button>
      </form>
    </div>
  );
}
