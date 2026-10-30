import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { deleteItinerary } from "@/modules/users/actions";

export const metadata = { title: "Roteiros salvos" };

type Snapshot = { day: number; totalKm: number; stops: { slug: string; name: string; arrive: string }[] }[];

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Roteiros salvos</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Itineraries /></Suspense>
    </main>
  );
}

async function Itineraries() {
  const supabase = await createClient();
  const { data } = await supabase.from("itineraries").select("id, name, query, snapshot, created_at").order("created_at", { ascending: false });
  if (!data?.length) return <p className="text-sm text-zinc-500">Nenhum roteiro salvo. Monte um pelo <Link href="/assistente" className="underline">assistente</Link> ou pela página de uma hospedagem.</p>;
  return (
    <ul className="flex flex-col gap-6">
      {data.map((it) => (
        <li key={it.id}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">{it.name}</h2>
            <span className="text-xs text-zinc-500">salvo em {formatDateTime(it.created_at)}</span>
            <Link href={`/roteiro?${it.query}`} className="text-sm text-emerald-700 underline dark:text-emerald-400">abrir com dados atuais</Link>
            <form action={deleteItinerary}><input type="hidden" name="itinerary_id" value={it.id} /><button className="text-xs text-red-700 underline dark:text-red-400">excluir</button></form>
          </div>
          <ol className="mt-1 text-sm">
            {(it.snapshot as Snapshot).map((d) => (
              <li key={d.day}>
                <strong>Dia {d.day}:</strong>{" "}
                {d.stops.length ? d.stops.map((s, i) => <span key={s.slug}>{i > 0 && " → "}<Link href={`/atracao/${s.slug}`} className="underline">{s.name}</Link> ({s.arrive})</span>) : "livre"}
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ul>
  );
}
