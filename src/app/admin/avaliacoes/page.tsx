import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { removeReview } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Avaliações" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Avaliações recentes</h1>
      <p className="text-sm text-zinc-500">Avaliações são publicadas na hora. Remova as que violarem as regras (ofensas, dados pessoais, propaganda); o motivo fica registrado.</p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><List /></Suspense>
    </main>
  );
}

async function List() {
  const { db } = await requireAdmin();
  const { data } = await db.from("reviews")
    .select("id, rating, comment, created_at, profiles(display_name), accommodations(slug, name), attractions(slug, name)")
    .order("created_at", { ascending: false }).limit(100);
  if (!data?.length) return <p className="text-sm text-zinc-500">Nenhuma avaliação.</p>;

  return (
    <ul className="flex flex-col gap-3">
      {data.map((r) => {
        const acc = r.accommodations as unknown as { slug: string; name: string } | null;
        const att = r.attractions as unknown as { slug: string; name: string } | null;
        const place = acc ? { href: `/hospedagem/${acc.slug}`, name: acc.name } : att ? { href: `/atracao/${att.slug}`, name: att.name } : null;
        return (
          <li key={r.id} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <p>
              <strong>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong> · {(r.profiles as unknown as { display_name: string | null } | null)?.display_name ?? "sem nome"}
              {place && <> · <Link href={place.href} className="underline">{place.name}</Link></>} <span className="text-zinc-500">· {formatDateTime(r.created_at)}</span>
            </p>
            {r.comment && <p className="mt-1 whitespace-pre-line">{r.comment}</p>}
            <div className="mt-2"><AdminForm action={removeReview} fields={{ id: r.id }} label="Remover" reason /></div>
          </li>
        );
      })}
    </ul>
  );
}
