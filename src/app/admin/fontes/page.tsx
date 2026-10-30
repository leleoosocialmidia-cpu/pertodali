import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { retryCell, toggleIntegration } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Fontes e coletas" };

export default function Page() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Fontes e coletas</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Sources /></Suspense>
    </main>
  );
}

const KIND: Record<string, string> = { api: "API", affiliate_link: "Links de afiliado", owner: "Proprietário", manual: "Manual" };
const STATUS: Record<string, string> = { running: "em andamento", ok: "ok", partial: "parcial", error: "erro" };
const cell = "border-b border-zinc-200 px-2 py-1.5 align-top dark:border-zinc-800";

async function Sources() {
  const { db } = await requireAdmin();
  const [{ data: integrations }, { data: logs }, { data: cells }] = await Promise.all([
    db.from("integrations").select("id, name, kind, enabled, requires_credentials, notes").order("id"),
    db.from("collection_logs").select("id, integration_id, status, area, records, error, started_at, finished_at").order("started_at", { ascending: false }).limit(50),
    db.from("collection_cells").select("cell, kind, attempts, last_error, started_at").eq("status", "erro").order("started_at", { ascending: false }).limit(50),
  ]);

  return (
    <>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Fontes de dados</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {(integrations ?? []).map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
              <span className="font-medium">{i.name}</span>
              <span className="text-zinc-500">· {KIND[i.kind] ?? i.kind}{i.requires_credentials && " · requer credenciais"}{i.notes && ` · ${i.notes}`}</span>
              <span className={i.enabled ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500"}>{i.enabled ? "Ligada" : "Desligada"}</span>
              <AdminForm action={toggleIntegration} fields={{ id: i.id, enabled: String(!i.enabled) }} label={i.enabled ? "Desligar" : "Ligar"} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Áreas com erro de coleta</h2>
        <p className="mb-2 text-xs text-zinc-500">Depois de 5 tentativas a área deixa de ser coletada automaticamente.</p>
        {!cells?.length ? <p className="text-sm text-zinc-500">Nenhuma.</p> : (
          <ul className="flex flex-col gap-2 text-sm">
            {cells.map((c) => (
              <li key={`${c.kind}:${c.cell}`} className="flex flex-wrap items-center gap-2">
                {c.kind === "accommodation" ? "Hospedagens" : "Atrações"} · célula {c.cell} · {c.attempts} tentativa(s)
                <span className="text-red-700 dark:text-red-400">{c.last_error}</span>
                <AdminForm action={retryCell} fields={{ cell: c.cell, kind: c.kind }} label="Tentar de novo" />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Últimas coletas</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr><th className={cell}>Início</th><th className={cell}>Fonte</th><th className={cell}>Situação</th><th className={cell}>Registros</th><th className={cell}>Duração</th><th className={cell}>Detalhes</th></tr></thead>
            <tbody>
              {(logs ?? []).map((l) => (
                <tr key={l.id}>
                  <td className={cell}>{formatDateTime(l.started_at)}</td>
                  <td className={cell}>{l.integration_id}</td>
                  <td className={`${cell} ${l.status === "error" ? "text-red-700 dark:text-red-400" : ""}`}>{STATUS[l.status] ?? l.status}</td>
                  <td className={cell}>{l.records}</td>
                  <td className={cell}>{l.finished_at ? `${Math.round((Date.parse(l.finished_at) - Date.parse(l.started_at)) / 1000)} s` : "—"}</td>
                  <td className={`${cell} break-all text-xs`}>{l.error ?? JSON.stringify(l.area)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!logs?.length && <p className="text-sm text-zinc-500">Nenhuma coleta registrada.</p>}
      </section>
    </>
  );
}
