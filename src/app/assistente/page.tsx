import Link from "next/link";
import { Suspense } from "react";
import { card } from "@/lib/ui";
import { getCurrentUser } from "@/lib/auth/user";
import { Assistant } from "./Assistant";
import { assistantTriesLeft } from "./actions";

export const metadata = { title: "Assistente de viagem" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <h1 className="text-3xl">Assistente de viagem <span className="ml-1 rounded-full bg-amber-100 px-2.5 py-0.5 align-middle font-sans text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">Premium</span></h1>
      <p className="mt-2 mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Conte o que você procura. As sugestões vêm só das hospedagens e atrações que existem na nossa base, com suas fontes.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Gate /></Suspense>
    </main>
  );
}

async function Gate() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className={`${card} flex flex-col gap-3`}>
        <p>Entre na sua conta para experimentar: o plano grátis inclui 2 pedidos ao assistente.</p>
        <Link href="/entrar?next=/assistente" className="self-start rounded-xl bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800">Entrar ou criar conta</Link>
      </div>
    );
  }
  return <Assistant triesLeft={await assistantTriesLeft(user.id, user.premium)} />;
}
