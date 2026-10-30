import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDateTime } from "@/lib/format";
import { markNotificationsRead, removeAlert } from "@/modules/users/actions";

export const metadata = { title: "Alertas e avisos" };

export default function Page() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Alertas de preço e avisos</h1>
      <p className="text-sm text-zinc-500">
        Os avisos aparecem aqui quando uma fonte autorizada registra um preço novo. Não há monitoramento contínuo: a atualização depende das próximas consultas às fontes. E-mail ainda não é enviado.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Alerts /></Suspense>
    </main>
  );
}

async function Alerts() {
  const supabase = await createClient();
  const [{ data: alerts }, { data: notes }] = await Promise.all([
    supabase.from("alerts").select("id, target_price, last_notified_at, accommodations(slug, name, last_checked_at, accommodation_offers(price, price_basis, last_checked_at))").order("created_at"),
    supabase.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(50),
  ]);
  type Acc = { slug: string; name: string; last_checked_at: string; accommodation_offers: { price: number | null; price_basis: string | null; last_checked_at: string }[] };
  const unread = (notes ?? []).some((n) => !n.read_at);

  return (
    <>
      <section>
        <h2 className="mb-2 font-semibold">Hospedagens acompanhadas</h2>
        {alerts?.length ? (
          <ul className="flex flex-col gap-2 text-sm">
            {alerts.map((al) => {
              const a = al.accommodations as unknown as Acc;
              const offers = a.accommodation_offers.filter((o) => o.price != null && o.price_basis === "diaria");
              const latest = [a.last_checked_at, ...a.accommodation_offers.map((o) => o.last_checked_at)].sort().at(-1)!;
              return (
                <li key={al.id} className="flex flex-wrap items-center gap-2">
                  <Link href={`/hospedagem/${a.slug}`} className="font-medium underline">{a.name}</Link>
                  <span className="text-zinc-500">
                    {al.target_price ? `alvo ${formatBRL(Number(al.target_price))}` : "qualquer mudança"} ·{" "}
                    {offers.length ? `hoje a partir de ${formatBRL(Math.min(...offers.map((o) => Number(o.price))))}` : "sem preço informado"} · dados de {formatDateTime(latest)}
                  </span>
                  <form action={removeAlert}><input type="hidden" name="alert_id" value={al.id} /><button className="text-xs text-red-700 underline dark:text-red-400">remover</button></form>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-zinc-500">Nenhum alerta. Crie um na página de uma hospedagem.</p>}
      </section>

      <section>
        <div className="mb-2 flex items-center gap-3">
          <h2 className="font-semibold">Avisos</h2>
          {unread && <form action={markNotificationsRead}><button className="text-xs underline">marcar todos como lidos</button></form>}
        </div>
        {notes?.length ? (
          <ul className="flex flex-col gap-2 text-sm">
            {notes.map((n) => (
              <li key={n.id} className={n.read_at ? "text-zinc-500" : ""}>
                <p className="font-medium">{!n.read_at && "● "}{n.title}</p>
                <p>{n.body} {n.link && <Link href={n.link} className="underline">ver</Link>}</p>
                <p className="text-xs text-zinc-500">{formatDateTime(n.created_at)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-zinc-500">Nenhum aviso ainda.</p>}
      </section>
    </>
  );
}
