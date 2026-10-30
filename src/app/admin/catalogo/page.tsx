import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { field, btn } from "@/components/user/ActionForm";
import { formatBRL, formatDateTime } from "@/lib/format";
import { VERIFICATION_LABELS } from "@/lib/verification";
import { requireAdmin } from "@/modules/admin/guard";
import { setModeration } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Catálogo e cadastros" };

const params = z.object({
  tipo: z.enum(["hospedagens", "atracoes"]).catch("hospedagens"),
  situacao: z.enum(["pendente", "publicado", "rejeitado", "todos"]).catch("pendente"),
  q: z.string().trim().max(100).catch(""),
});

export default function Page({ searchParams }: PageProps<"/admin/catalogo">) {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Catálogo e cadastros</h1>
      <p className="text-sm text-zinc-500">Cadastros de proprietários nascem pendentes e só aparecem ao público depois de aprovados.</p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Catalog searchParams={searchParams} /></Suspense>
    </main>
  );
}

type Offer = { price: number | null; price_basis: string | null; conditions: string | null; integration_id: string };

async function Catalog({ searchParams }: Pick<PageProps<"/admin/catalogo">, "searchParams">) {
  const { db } = await requireAdmin();
  const p = params.parse(await searchParams);
  // Vírgulas e parênteses quebram o filtro .or() do PostgREST; % e _ viram literais.
  const term = p.q.replace(/[,()]/g, " ").replace(/[%_\\]/g, "\\$&");
  const like = term.trim() ? `%${term}%` : null;

  const filters = (
    <Form action="/admin/catalogo" className="flex flex-wrap items-end gap-2">
      <select name="tipo" defaultValue={p.tipo} aria-label="Tipo" className={field}>
        <option value="hospedagens">Hospedagens</option>
        <option value="atracoes">Atrações</option>
      </select>
      <select name="situacao" defaultValue={p.situacao} aria-label="Situação" className={field}>
        <option value="pendente">Pendentes</option>
        <option value="publicado">Publicadas</option>
        <option value="rejeitado">Rejeitadas</option>
        <option value="todos">Todas</option>
      </select>
      <input name="q" defaultValue={p.q} placeholder="Nome ou cidade" aria-label="Nome ou cidade" className={field} />
      <button className={btn}>Filtrar</button>
    </Form>
  );

  if (p.tipo === "atracoes") {
    let query = db.from("attractions")
      .select("id, slug, name, city, state, verification_status, last_checked_at, attraction_categories(label)")
      .is("merged_into", null).order("name").limit(100);
    if (like) query = query.or(`name.ilike.${like},city.ilike.${like}`);
    const { data } = await query;
    return (
      <>
        {filters}
        <p className="text-xs text-zinc-500">Atrações vêm de fontes abertas (OpenStreetMap e Wikidata); correções devem ser feitas na própria fonte.</p>
        <ul className="flex flex-col gap-1 text-sm">
          {(data ?? []).map((a) => (
            <li key={a.id}>
              <Link href={`/atracao/${a.slug}`} className="underline">{a.name}</Link> · {(a.attraction_categories as unknown as { label: string } | null)?.label} · {[a.city, a.state].filter(Boolean).join("/") || "—"}{" "}
              <span className="text-zinc-500">· {VERIFICATION_LABELS[a.verification_status]} · {formatDateTime(a.last_checked_at)}</span>
            </li>
          ))}
        </ul>
        {!data?.length && <p className="text-sm text-zinc-500">Nada encontrado.</p>}
      </>
    );
  }

  let query = db.from("accommodations")
    .select("id, slug, name, city, state, moderation, owner_id, created_at, description, address, phone, website, accommodation_types(label), accommodation_offers(price, price_basis, conditions, integration_id), profiles!accommodations_owner_id_fkey(display_name)")
    .is("merged_into", null).order("created_at", { ascending: false }).limit(100);
  if (p.situacao !== "todos") query = query.eq("moderation", p.situacao);
  if (like) query = query.or(`name.ilike.${like},city.ilike.${like}`);
  const { data, error } = await query;
  if (error) console.error(error);

  return (
    <>
      {filters}
      {!data?.length && <p className="text-sm text-zinc-500">Nada encontrado.</p>}
      <ul className="flex flex-col gap-3">
        {(data ?? []).map((a) => (
          <li key={a.id} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <p className="font-medium">
              <Link href={`/hospedagem/${a.slug}`} className="underline">{a.name}</Link>{" "}
              <span className="text-zinc-500">· {(a.accommodation_types as unknown as { label: string } | null)?.label} · {a.moderation}</span>
            </p>
            <p className="text-zinc-600 dark:text-zinc-400">{[a.address, a.city, a.state].filter(Boolean).join(", ")}{a.phone && ` · ${a.phone}`}{a.website && ` · ${a.website}`}</p>
            {a.owner_id && <p>Cadastrado pelo proprietário: {(a.profiles as unknown as { display_name: string | null } | null)?.display_name ?? "sem nome"} · {formatDateTime(a.created_at)}</p>}
            {(a.accommodation_offers as unknown as Offer[]).filter((o) => o.price != null).map((o, i) => (
              <p key={i}>Preço informado: {formatBRL(Number(o.price))} {o.price_basis} ({o.integration_id}){o.conditions && ` · ${o.conditions}`}</p>
            ))}
            {a.description && <p className="mt-1 line-clamp-3 whitespace-pre-line text-zinc-600 dark:text-zinc-400">{a.description}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {a.moderation !== "publicado" && <AdminForm action={setModeration} fields={{ id: a.id, moderation: "publicado" }} label="Aprovar e publicar" />}
              {a.moderation !== "rejeitado" && <AdminForm action={setModeration} fields={{ id: a.id, moderation: "rejeitado" }} label={a.moderation === "publicado" ? "Despublicar" : "Rejeitar"} />}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
