import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";

export const metadata = { title: "Administração" };

export default function Page() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Visão geral</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Overview /></Suspense>
    </main>
  );
}

const CARDS: [string, string][] = [
  ["users", "Usuários"], ["users_7d", "Novos usuários (7 dias)"], ["admins", "Administradores"],
  ["accommodations", "Hospedagens publicadas"], ["pending_listings", "Cadastros pendentes"], ["pending_claims", "Reivindicações pendentes"], ["attractions", "Atrações"],
  ["pending_duplicates", "Duplicidades a revisar"], ["reviews", "Avaliações"], ["reviews_7d", "Avaliações (7 dias)"],
  ["favorites", "Favoritos"], ["itineraries", "Roteiros salvos"], ["alerts", "Alertas ativos"],
  ["searches_7d", "Pesquisas de usuários logados (7 dias)"], ["collections_7d", "Coletas (7 dias)"],
  ["collection_errors_7d", "Coletas com erro (7 dias)"], ["avg_collection_s_7d", "Duração média da coleta (s)"], ["cells_error", "Áreas com erro de coleta"],
];

async function Overview() {
  const { db } = await requireAdmin();
  const [{ data: stats }, { data: audit }, { count: pendingClaims }] = await Promise.all([
    db.rpc("admin_overview"),
    db.from("admin_audit").select("id, action, target, details, created_at, profiles(display_name)").order("created_at", { ascending: false }).limit(20),
    db.from("listing_claims").select("id", { count: "exact", head: true }).eq("status", "pendente"),
  ]);
  const s = { ...(stats as Record<string, number | null> | null), pending_claims: pendingClaims } as Record<string, number | null>;
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CARDS.map(([k, label]) => (
          <div key={k} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="font-display text-3xl font-semibold text-emerald-900 dark:text-emerald-200">{s[k] == null ? "—" : Number(s[k]).toLocaleString("pt-BR")}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-zinc-500">
        Não há medição de visitas, tempo de resposta das páginas nem uso do assistente: isso exige uma ferramenta de análise (fase 10).
      </p>
      <section>
        <h2 className="mb-4 text-2xl">Últimas ações administrativas</h2>
        {!audit?.length ? <p className="text-sm text-zinc-500">Nenhuma ação registrada.</p> : (
          <ul className="flex flex-col gap-1 text-sm">
            {audit.map((a) => (
              <li key={a.id}>
                {formatDateTime(a.created_at)} · {(a.profiles as unknown as { display_name: string | null } | null)?.display_name ?? "Admin"} · <strong>{a.action}</strong> {a.target}
                {Object.keys(a.details ?? {}).length > 0 && <span className="text-zinc-500"> · {JSON.stringify(a.details)}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
