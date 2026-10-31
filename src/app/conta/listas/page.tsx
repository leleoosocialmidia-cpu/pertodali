import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Thumb } from "@/components/PlaceMedia";
import { deleteList, removeListItem } from "@/modules/users/actions";

export const metadata = { title: "Listas de viagem" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Listas de viagem</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Lists /></Suspense>
    </main>
  );
}

async function Lists() {
  const supabase = await createClient();
  const { data: lists } = await supabase
    .from("travel_lists")
    .select("id, name, travel_list_items(id, accommodations(slug, name, photo_url), attractions(slug, name, photo_url))")
    .order("created_at");
  if (!lists?.length) return <p className="text-sm text-zinc-500">Nenhuma lista. Crie uma pelo botão &quot;Adicionar a uma lista&quot; nas páginas de hospedagens e atrações.</p>;

  type Place = { slug: string; name: string; photo_url: string | null };
  type Item = { id: number; accommodations: Place | null; attractions: Place | null };
  return (
    <ul className="flex flex-col gap-6">
      {lists.map((l) => (
        <li key={l.id}>
          <div className="flex items-center gap-3">
            <h2 className="font-semibold">{l.name}</h2>
            <form action={deleteList}><input type="hidden" name="list_id" value={l.id} /><button className="text-xs text-red-700 underline dark:text-red-400">excluir lista</button></form>
          </div>
          <ul className="mt-1 flex flex-col gap-1 text-sm">
            {(l.travel_list_items as unknown as Item[]).map((i) => {
              const target = i.accommodations ? { ...i.accommodations, base: "/hospedagem" } : { ...i.attractions!, base: "/atracao" };
              return (
                <li key={i.id} className="flex items-center gap-2">
                  <Thumb url={target.photo_url} />
                  <Link href={`${target.base}/${target.slug}`} className="underline">{target.name}</Link>
                  <span className="text-zinc-500">{i.accommodations ? "hospedagem" : "atração"}</span>
                  <form action={removeListItem}><input type="hidden" name="item_id" value={i.id} /><button className="text-xs text-red-700 underline dark:text-red-400">remover</button></form>
                </li>
              );
            })}
            {!l.travel_list_items.length && <li className="text-zinc-500">Vazia.</li>}
          </ul>
        </li>
      ))}
    </ul>
  );
}
