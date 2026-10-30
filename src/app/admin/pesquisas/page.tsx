import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";

export const metadata = { title: "Pesquisas" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Pesquisas mais feitas (30 dias)</h1>
      <p className="text-sm text-zinc-500">
        Contagem agregada, sem identificar quem pesquisou. Só entram buscas de usuários logados (o histórico é gravado na conta);
        buscas de visitantes não são registradas.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Top /></Suspense>
    </main>
  );
}

async function Top() {
  const { db } = await requireAdmin();
  const { data } = await db.rpc("admin_top_searches", { p_days: 30 });
  const rows = (data ?? []) as { label: string; total: number; last_at: string }[];
  if (!rows.length) return <p className="text-sm text-zinc-500">Nenhuma pesquisa no período.</p>;
  return (
    <ol className="flex list-decimal flex-col gap-1 pl-6 text-sm">
      {rows.map((r) => (
        <li key={r.label}>{r.label} · <strong>{r.total}</strong> <span className="text-zinc-500">· última em {formatDateTime(r.last_at)}</span></li>
      ))}
      <li className="list-none pt-2 text-xs text-zinc-500"><Link href="/admin/fontes" className="underline">Ver coletas disparadas pelas buscas</Link></li>
    </ol>
  );
}
