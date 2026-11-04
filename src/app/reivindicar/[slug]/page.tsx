import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/user";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ClaimForm } from "./ClaimForm";

export const metadata = { title: "Reivindicar cadastro" };

export default function Page({ params }: PageProps<"/reivindicar/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Claim params={params} />
      </Suspense>
    </main>
  );
}

async function Claim({ params }: Pick<PageProps<"/reivindicar/[slug]">, "params">) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(`/reivindicar/${slug}`)}`);
  const supabase = await createClient();
  const { data: place } = await supabase.from("accommodations").select("id, slug, name, city, state, owner_id, merged_into").eq("slug", slug).maybeSingle();
  if (!place) notFound();
  const { data: claim } = await supabase.from("listing_claims").select("status, review_note, created_at")
    .eq("accommodation_id", place.id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const notice = "rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200";

  return (
    <>
      <h1 className="text-3xl leading-tight">Reivindicar {place.name}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{[place.city, place.state].filter(Boolean).join(" · ")}</p>
      {place.owner_id === user.id ? (
        <p role="status" className={notice}>Você já é o responsável por este cadastro. As fotos e as informações são editadas na página do lugar.</p>
      ) : place.owner_id || place.merged_into ? (
        <p role="status" className={notice}>Este cadastro não pode ser reivindicado: ele já tem um responsável ou foi agrupado com outro.</p>
      ) : claim?.status === "pendente" ? (
        <p role="status" className={notice}>Pedido enviado em {formatDateTime(claim.created_at)} e em análise. A resposta aparece nas suas notificações e em Minha conta.</p>
      ) : (
        <>
          {claim?.status === "rejeitado" && (
            <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Seu pedido anterior não foi aprovado{claim.review_note ? `: ${claim.review_note}.` : "."} Você pode enviar um novo com mais detalhes.
            </p>
          )}
          <p className="text-sm">
            Gratuito. Depois da aprovação, você envia fotos e completa telefone, site, descrição, comodidades e preço, e a atualização automática deixa de alterar esses dados.
            Nossa equipe confere o vínculo pelos contatos públicos do lugar antes de liberar. O telefone e a confirmação são apagados assim que o pedido é decidido.
          </p>
          <ClaimForm accommodationId={place.id} />
        </>
      )}
      <Link href={`/hospedagem/${place.slug}`} className="text-sm underline">Voltar para a página do lugar</Link>
    </>
  );
}
