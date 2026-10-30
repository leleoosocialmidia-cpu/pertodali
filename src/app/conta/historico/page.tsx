import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { clearHistory } from "@/modules/users/actions";

export const metadata = { title: "Histórico de pesquisa" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Histórico de pesquisa</h1>
      <p className="text-sm text-zinc-500">Guardamos suas últimas 100 buscas no Explorar enquanto você está logado. Você pode apagar tudo a qualquer momento.</p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><History /></Suspense>
    </main>
  );
}

async function History() {
  const supabase = await createClient();
  const { data } = await supabase.from("searches").select("id, label, query, created_at").order("created_at", { ascending: false }).limit(100);
  if (!data?.length) return <p className="text-sm text-zinc-500">Nenhuma pesquisa registrada.</p>;
  return (
    <>
      <form action={clearHistory}><button className="text-sm text-red-700 underline dark:text-red-400">Apagar histórico</button></form>
      <ul className="flex flex-col gap-1 text-sm">
        {data.map((s) => (
          <li key={s.id}>
            <Link href={`/explorar?${s.query}`} className="underline">{s.label}</Link> <span className="text-zinc-500">· {formatDateTime(s.created_at)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
