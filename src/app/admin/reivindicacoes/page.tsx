import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { reviewClaim } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Reivindicações" };

const RELATION: Record<string, string> = { proprietario: "Proprietário", gerente: "Gerente", funcionario: "Funcionário autorizado" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Reivindicações de cadastro</h1>
      <p className="text-sm text-zinc-500">Confirme pelo telefone ou site públicos do lugar, nunca só pelo contato informado no pedido. Ao decidir, o telefone e a confirmação são apagados.</p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Claims /></Suspense>
    </main>
  );
}

type Place = { slug: string; name: string; city: string | null; state: string | null; phone: string | null; website: string | null };

async function Claims() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("listing_claims")
    .select("id, relation, contact_phone, evidence, created_at, accommodations(slug, name, city, state, phone, website), profiles(display_name)")
    .eq("status", "pendente").order("created_at").limit(100);
  if (error) console.error(error);
  if (!data?.length) return <p className="text-sm text-zinc-500">Nenhum pedido pendente.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {data.map((c) => {
        const place = c.accommodations as unknown as Place;
        return (
          <li key={c.id} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <p className="font-medium"><Link href={`/hospedagem/${place.slug}`} className="underline">{place.name}</Link> <span className="text-zinc-500">· {[place.city, place.state].filter(Boolean).join("/") || "—"}</span></p>
            <p className="text-zinc-600 dark:text-zinc-400">Contatos públicos do lugar: {[place.phone, place.website].filter(Boolean).join(" · ") || "nenhum"}</p>
            <p className="mt-2">{(c.profiles as unknown as { display_name: string | null } | null)?.display_name ?? "Sem nome"} · {RELATION[c.relation]} · {c.contact_phone} · {formatDateTime(c.created_at)}</p>
            <p className="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{c.evidence}</p>
            <div className="mt-2 flex flex-wrap items-start gap-2">
              <AdminForm action={reviewClaim} fields={{ id: c.id, decision: "aprovar" }} label="Aprovar" />
              <AdminForm action={reviewClaim} fields={{ id: c.id, decision: "recusar" }} label="Recusar" reason />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
