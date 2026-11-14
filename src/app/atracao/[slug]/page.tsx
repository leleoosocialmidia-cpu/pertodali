import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { confidenceLabel, VERIFICATION_LABELS } from "@/lib/verification";
import { formatDistance, haversineMeters, openingHoursPtBr, parseCoordinates } from "@/modules/geo/coords";
import { PlaceMap } from "@/components/PlaceMap";
import { PlaceDetails, PlacePhoto } from "@/components/PlaceMedia";
import { PlaceTools } from "@/components/user/PlaceTools";
import { SourceBadge } from "@/components/SourceBadge";
import { PlaceSkeleton } from "@/components/PlaceSkeleton";
import { Reviews } from "@/components/user/Reviews";
import { actionLink, btn, btnPrimary, chip, chipBase } from "@/lib/ui";

const INFO_TYPE: Record<string, string> = { atracao: "atração", descricao: "descrição", foto: "foto" };

const SOURCE_NOTE: Record<string, string> = {
  osm: "OpenStreetMap — dado colaborativo, não verificado",
  wikidata: "Wikidata",
  wikipedia: "Wikipédia (CC BY-SA 4.0)",
};

export default function Page({ params, searchParams }: PageProps<"/atracao/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <Suspense fallback={<PlaceSkeleton />}>
        <Attraction params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Attraction({ params, searchParams }: PageProps<"/atracao/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();

  const { data: a } = await supabase
    .from("attractions")
    .select("id, name, category_id, description, description_source, address, city, state, lat, lng, phone, website, social, opening_hours, fee, fee_text, entry_price, rating, rating_count, wikipedia_url, photo_url, photo_page_url, photo_author, photo_license, details, confidence, verification_status, last_checked_at, attraction_categories(label)")
    .eq("slug", slug)
    .maybeSingle();
  if (!a) notFound();

  const { data: sources } = await supabase
    .from("source_records")
    .select("id, integration_id, source_url, info_type, verification_status, discovered_at, last_checked_at, integrations(name)")
    .eq("attraction_id", a.id);

  const category = (a.attraction_categories as unknown as { label: string } | null)?.label;
  const reference = typeof query.de === "string" ? parseCoordinates(query.de) : null;
  const social = (a.social ?? {}) as Record<string, string>;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        {category && <p className={`${chipBase} self-start border-emerald-100 bg-emerald-50 font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300`}>{category}</p>}
        <h1 className="text-4xl leading-tight sm:text-5xl">{a.name}</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          {[a.address, a.city, a.state].filter(Boolean).join(" · ") || "Endereço não informado pela fonte"}
        </p>
        <ul className="flex flex-wrap gap-2">
          {reference && <li className={chip}>{formatDistance(haversineMeters(reference, a))} em linha reta do ponto da sua busca</li>}
          <li className={chip}>Confiabilidade <strong>{confidenceLabel(Number(a.confidence))}</strong></li>
          <li className={chip}>{VERIFICATION_LABELS[a.verification_status]} · última verificação {formatDateTime(a.last_checked_at)}</li>
        </ul>
      </header>

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <PlacePhoto id={a.id} place={a} kind="atracao" category={a.category_id} label={category} />

          {a.description && (
            <section>
              <p>{a.description}</p>
              <p className="mt-1 text-xs text-zinc-500">
                Fonte: {SOURCE_NOTE[a.description_source ?? ""] ?? "não informada"}
                {a.description_source === "wikipedia" && a.wikipedia_url && <> · <a href={a.wikipedia_url} rel="noopener" target="_blank" className="underline">artigo completo</a></>}
              </p>
            </section>
          )}

          <section>
            <h2 className="mb-4 text-2xl">Visita</h2>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-zinc-500">Horários</dt>
              <dd>{a.opening_hours ? <>{openingHoursPtBr(a.opening_hours)} <span className="text-zinc-500">(não verificado)</span></> : "Não informado"}</dd>
              <dt className="text-zinc-500">Entrada</dt>
              <dd>
                {a.fee ? <>{a.fee === "gratuito" ? "Gratuita" : "Paga"}{a.fee_text && ` — ${a.fee_text}`} <span className="text-zinc-500">(não verificado)</span></> : "Não informado"}
              </dd>
              <dt className="text-zinc-500">Avaliações</dt>
              <dd>{a.rating ? `${a.rating} (${a.rating_count ?? 0})` : "Sem avaliações ainda"}</dd>
            </dl>
            <p className="mt-2 text-xs text-zinc-500">Confirme horários e preços com o local antes de ir.</p>
          </section>

          <PlaceDetails details={a.details as Record<string, string> | null} />

          <section>
            <h2 className="mb-4 text-2xl">Contato</h2>
            {(a.phone || a.website) && (
              <div className="mb-3 flex flex-wrap gap-2">
                {a.phone && <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} className={btnPrimary}>Ligar · {a.phone}</a>}
                {a.website && <a href={a.website} rel="noopener nofollow" target="_blank" className={`${btn} font-semibold`}>Site oficial</a>}
              </div>
            )}
            <ul className="flex flex-col gap-1 text-sm">
              {Object.entries(social).map(([k, v]) => (
                <li key={k}><span className="capitalize">{k}</span>: <a href={v.startsWith("http") ? v : `https://${k}.com/${v.replace(/^@/, "")}`} rel="noopener nofollow" target="_blank" className="break-all underline">{v}</a></li>
              ))}
              {!a.phone && !a.website && !Object.keys(social).length && <li className="text-zinc-500">Nenhum contato informado pelas fontes.</li>}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-2 md:sticky md:top-24 md:self-start">
          <div className="h-72 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800"><PlaceMap kind="attraction" id={a.id} name={a.name} lat={a.lat} lng={a.lng} /></div>
          <p className="text-xs text-zinc-500">Coordenadas: {a.lat.toFixed(5)}, {a.lng.toFixed(5)}</p>
          <Link href={`/explorar?lat=${a.lat.toFixed(5)}&lng=${a.lng.toFixed(5)}&r=10&label=${encodeURIComponent(a.name)}`} className={`${actionLink} text-sm`}>
            Ver hospedagens e atrações perto daqui
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Suspense fallback={null}>
          <PlaceTools kind="attraction" id={a.id} back={`/atracao/${slug}`} />
        </Suspense>
        <Suspense fallback={null}>
          <Reviews kind="attraction" id={a.id} />
        </Suspense>
      </div>

      {sources && sources.length > 0 && <section>
        <h2 className="mb-4 text-2xl">Fontes</h2>
        <ul className="flex flex-col gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          {sources?.map((s) => (
            <li key={s.id}>
              <SourceBadge id={s.id} integrationId={s.integration_id} name={(s.integrations as unknown as { name: string }).name} discoveredAt={s.discovered_at} checkedAt={s.last_checked_at} /> ({INFO_TYPE[s.info_type ?? ""] ?? s.info_type})
              {s.source_url && <> — <a href={s.source_url} rel="noopener nofollow" target="_blank" className="break-all underline">registro original</a></>}
              {" "}· {VERIFICATION_LABELS[s.verification_status]} · descoberto em {formatDateTime(s.discovered_at)} · última consulta {formatDateTime(s.last_checked_at)}
            </li>
          ))}
        </ul>
      </section>}
    </article>
  );
}
