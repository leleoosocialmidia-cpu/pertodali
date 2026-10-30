import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { deleteComparison } from "@/modules/users/actions";

export const metadata = { title: "Comparações salvas" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Comparações salvas</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Comparisons /></Suspense>
    </main>
  );
}

async function Comparisons() {
  const supabase = await createClient();
  const { data } = await supabase.from("saved_comparisons").select("id, name, accommodation_ids, created_at").order("created_at", { ascending: false });
  if (!data?.length) return <p className="text-sm text-zinc-500">Nenhuma. Selecione hospedagens em <Link href="/conta/favoritos" className="underline">Favoritos</Link> e compare.</p>;
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {data.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-3">
          <Link href={`/comparar?${(c.accommodation_ids as string[]).map((id) => `ids=${id}`).join("&")}`} className="font-medium underline">{c.name}</Link>
          <span className="text-zinc-500">{(c.accommodation_ids as string[]).length} hospedagens · {formatDateTime(c.created_at)}</span>
          <form action={deleteComparison}><input type="hidden" name="comparison_id" value={c.id} /><button className="text-xs text-red-700 underline dark:text-red-400">excluir</button></form>
        </li>
      ))}
    </ul>
  );
}
