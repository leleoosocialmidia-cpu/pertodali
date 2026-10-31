import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Thumb } from "@/components/PlaceMedia";
import { formatBRL } from "@/lib/format";

export const metadata = { title: "Favoritos" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Favoritos</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Favorites /></Suspense>
    </main>
  );
}

async function Favorites() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("favorites")
    .select("created_at, accommodations(id, slug, name, city, state, photo_url, accommodation_offers(price, price_basis)), attractions(slug, name, city, state, photo_url)")
    .order("created_at", { ascending: false });
  type Acc = { id: string; slug: string; name: string; city: string | null; state: string | null; photo_url: string | null; accommodation_offers: { price: number | null; price_basis: string | null }[] };
  type Att = { slug: string; name: string; city: string | null; state: string | null; photo_url: string | null };
  const acc = (data ?? []).map((f) => f.accommodations as unknown as Acc | null).filter((a): a is Acc => !!a);
  const att = (data ?? []).map((f) => f.attractions as unknown as Att | null).filter((a): a is Att => !!a);

  if (!acc.length && !att.length) return <p className="text-sm text-zinc-500">Nada salvo ainda. Use ☆ Favoritar nas páginas de hospedagens e atrações.</p>;

  return (
    <>
      <section>
        <h2 className="mb-2 font-semibold">Hospedagens</h2>
        {acc.length ? (
          <form action="/comparar" className="flex flex-col gap-2">
            <ul className="flex flex-col gap-1 text-sm">
              {acc.map((a) => {
                const prices = a.accommodation_offers.filter((o) => o.price_basis === "diaria" && o.price != null).map((o) => Number(o.price));
                return (
                  <li key={a.id} className="flex items-center gap-2">
                    <input type="checkbox" name="ids" value={a.id} aria-label={`Comparar ${a.name}`} />
                    <Thumb url={a.photo_url} />
                    <Link href={`/hospedagem/${a.slug}`} className="underline">{a.name}</Link>
                    <span className="text-zinc-500">{[a.city, a.state].filter(Boolean).join(" · ")}{prices.length ? ` · a partir de ${formatBRL(Math.min(...prices))}/diária` : ""}</span>
                  </li>
                );
              })}
            </ul>
            <button className="self-start rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Comparar selecionadas (2 a 4)</button>
          </form>
        ) : <p className="text-sm text-zinc-500">Nenhuma.</p>}
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Atrações</h2>
        {att.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {att.map((a) => <li key={a.slug} className="flex items-center gap-2"><Thumb url={a.photo_url} /><Link href={`/atracao/${a.slug}`} className="underline">{a.name}</Link> <span className="text-zinc-500">{[a.city, a.state].filter(Boolean).join(" · ")}</span></li>)}
          </ul>
        ) : <p className="text-sm text-zinc-500">Nenhuma.</p>}
      </section>
    </>
  );
}
