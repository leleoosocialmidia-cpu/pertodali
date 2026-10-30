import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { reviewDuplicate } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Duplicidades" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Possíveis duplicidades</h1>
      <p className="text-sm text-zinc-500">
        Pares com semelhança entre 60% e 89% (nome, distância, telefone e site). A partir de 90% o sistema agrupa sozinho.
        Agrupar esconde o registro duplicado das buscas sem apagá-lo, e pode ser desfeito.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Queue /></Suspense>
    </main>
  );
}

type Acc = { id: string; slug: string; name: string; address: string | null; city: string | null; phone: string | null; website: string | null; owner_id: string | null };
const ACC = "id, slug, name, address, city, phone, website, owner_id";

function Side({ x }: { x: Acc }) {
  return (
    <div className="flex-1">
      <p className="font-medium"><Link href={`/hospedagem/${x.slug}`} className="underline">{x.name}</Link>{x.owner_id && <span className="text-zinc-500"> · do proprietário</span>}</p>
      <p className="text-zinc-600 dark:text-zinc-400">{[x.address, x.city].filter(Boolean).join(", ") || "Sem endereço"}</p>
      <p className="text-zinc-600 dark:text-zinc-400">{[x.phone, x.website].filter(Boolean).join(" · ") || "Sem contato"}</p>
    </div>
  );
}

async function Queue() {
  const { db } = await requireAdmin();
  const [{ data: pending }, { data: merged }] = await Promise.all([
    db.from("duplicate_candidates")
      .select(`id, score, reasons, a:accommodations!duplicate_candidates_a_id_fkey(${ACC}), b:accommodations!duplicate_candidates_b_id_fkey(${ACC})`)
      .eq("status", "pending").order("score", { ascending: false }).limit(50),
    db.from("duplicate_candidates")
      .select("id, reviewed_at, a:accommodations!duplicate_candidates_a_id_fkey(name), b:accommodations!duplicate_candidates_b_id_fkey(name)")
      .eq("status", "merged").order("reviewed_at", { ascending: false }).limit(20),
  ]);

  return (
    <>
      {!pending?.length && <p className="text-sm text-zinc-500">Fila vazia.</p>}
      <ul className="flex flex-col gap-3">
        {(pending ?? []).map((c) => {
          const a = c.a as unknown as Acc, b = c.b as unknown as Acc;
          return (
            <li key={c.id} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
              <p className="mb-2 text-zinc-500">
                Semelhança {Math.round(Number(c.score) * 100)}%
                {Object.entries(c.reasons as Record<string, number>).map(([k, v]) => ` · ${k} ${Math.round(v * 100)}%`)}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row"><Side x={a} /><Side x={b} /></div>
              <div className="mt-2 flex flex-wrap gap-2">
                <AdminForm action={reviewDuplicate} fields={{ id: String(c.id), decision: "merge", keep: a.id }} label={`Agrupar e manter “${a.name}”`} />
                <AdminForm action={reviewDuplicate} fields={{ id: String(c.id), decision: "merge", keep: b.id }} label={`Agrupar e manter “${b.name}”`} />
                <AdminForm action={reviewDuplicate} fields={{ id: String(c.id), decision: "reject" }} label="São diferentes" />
              </div>
            </li>
          );
        })}
      </ul>
      {!!merged?.length && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Agrupados recentemente</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {merged.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                {(c.a as unknown as { name: string }).name} + {(c.b as unknown as { name: string }).name}
                <span className="text-zinc-500">· {c.reviewed_at && formatDateTime(c.reviewed_at)}</span>
                <AdminForm action={reviewDuplicate} fields={{ id: String(c.id), decision: "unmerge" }} label="Desfazer" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
