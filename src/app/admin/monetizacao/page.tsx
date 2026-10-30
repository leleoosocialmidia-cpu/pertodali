import Link from "next/link";
import { Suspense } from "react";
import { formatBRL, formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { endSponsorship } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";
import { SponsorshipForm, TemplateForm } from "./Forms";

export const metadata = { title: "Monetização" };

export default function Page() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Monetização</h1>
      <p className="text-sm text-zinc-500">
        Fase de testes: nada é cobrado automaticamente. Destaques aparecem num bloco marcado como &quot;Patrocinado&quot;, separado dos resultados,
        e não alteram a ordem nem o menor preço. Cliques são contados sem dados pessoais.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Monetization /></Suspense>
    </main>
  );
}

const KIND: Record<string, string> = { oferta: "Link de preço", afiliado: "Link de parceiro", patrocinado: "Destaque patrocinado" };

async function Monetization() {
  const { db } = await requireAdmin();
  const [{ data: affiliates }, { data: sponsorships }, { data: clicks }] = await Promise.all([
    db.from("integrations").select("id, name, enabled, link_template, notes").eq("kind", "affiliate_link").order("id"),
    db.from("sponsorships").select("id, starts_at, ends_at, active, amount, notes, accommodations(slug, name), attractions(slug, name)").order("created_at", { ascending: false }).limit(50),
    db.rpc("click_report", { p_days: 30 }),
  ]);
  const clickRows = (clicks ?? []) as { kind: string; integration_id: string | null; total: number }[];
  const now = new Date().toISOString();

  return (
    <>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Programas de afiliados</h2>
        <p className="mb-2 text-xs text-zinc-500">
          Cole o formato de link fornecido pelo programa depois da aprovação (não inventamos parâmetros).
          Com o modelo salvo, ligue a fonte em <Link href="/admin/fontes" className="underline">Fontes e coletas</Link>; a página da hospedagem passa a mostrar o link de parceiro com o aviso de comissão.
        </p>
        <ul className="flex flex-col gap-3 text-sm">
          {(affiliates ?? []).map((a) => (
            <li key={a.id} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="mb-2"><strong>{a.name}</strong> · {a.enabled ? "ligado" : "desligado"}{a.notes && <span className="text-zinc-500"> · {a.notes}</span>}</p>
              <TemplateForm id={a.id} template={a.link_template} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Destaques patrocinados</h2>
        <p className="mb-2 text-xs text-zinc-500">No Explorar aparecem até 2 destaques em vigor dentro do raio da busca. Só hospedagens publicadas aparecem.</p>
        <SponsorshipForm />
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {(sponsorships ?? []).map((s) => {
            const acc = s.accommodations as unknown as { slug: string; name: string } | null;
            const att = s.attractions as unknown as { slug: string; name: string } | null;
            const live = s.active && s.starts_at <= now && s.ends_at > now;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2">
                {acc ? <Link href={`/hospedagem/${acc.slug}`} className="underline">{acc.name}</Link> : att && <Link href={`/atracao/${att.slug}`} className="underline">{att.name}</Link>}
                <span className="text-zinc-500">· até {formatDateTime(s.ends_at)} · {formatBRL(Number(s.amount))}{s.notes && ` · ${s.notes}`}</span>
                <span className={live ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500"}>{live ? "em vigor" : "encerrado"}</span>
                {live && <AdminForm action={endSponsorship} fields={{ id: s.id }} label="Encerrar" />}
              </li>
            );
          })}
          {!sponsorships?.length && <li className="text-zinc-500">Nenhum destaque.</li>}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Cliques de saída (30 dias)</h2>
        {!clickRows.length ? <p className="text-sm text-zinc-500">Nenhum clique registrado.</p> : (
          <ul className="flex flex-col gap-1 text-sm">
            {clickRows.map((c) => <li key={`${c.kind}:${c.integration_id}`}>{KIND[c.kind] ?? c.kind}{c.integration_id && ` · ${c.integration_id}`}: <strong>{c.total}</strong></li>)}
          </ul>
        )}
        <p className="mt-2 text-xs text-zinc-500">Comissões e reservas confirmadas só aparecem no painel de cada programa de afiliados; aqui contamos apenas os cliques.</p>
      </section>
    </>
  );
}
