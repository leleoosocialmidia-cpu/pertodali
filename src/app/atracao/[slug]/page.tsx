import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { confidenceLabel, VERIFICATION_LABELS } from "@/lib/verification";
import { formatDistance, haversineMeters, openingHoursPtBr, parseCoordinates } from "@/modules/geo/coords";
import { PlaceMap } from "@/components/PlaceMap";
import { PlaceTools } from "@/components/user/PlaceTools";
import { Reviews } from "@/components/user/Reviews";

const INFO_TYPE: Record<string, string> = { atracao: "atração", descricao: "descrição", foto: "foto" };

const SOURCE_NOTE: Record<string, string> = {
  osm: "OpenStreetMap — dado colaborativo, não verificado",
  wikidata: "Wikidata",
  wikipedia: "Wikipédia (CC BY-SA 4.0)",
};

export default function Page({ params, searchParams }: PageProps<"/atracao/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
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
    .select("id, name, description, description_source, address, city, state, lat, lng, phone, website, social, opening_hours, fee, fee_text, entry_price, rating, rating_count, wikipedia_url, photo_url, photo_page_url, photo_author, photo_license, confidence, verification_status, last_checked_at, attraction_categories(label)")
    .eq("slug", slug)
    .maybeSingle();
  if (!a) notFound();

  const { data: sources } = await supabase
    .from("source_records")
    .select("id, source_url, info_type, verification_status, discovered_at, last_checked_at, integrations(name)")
    .eq("attraction_id", a.id);

  const category = (a.attraction_categories as unknown as { label: string } | null)?.label;
  const reference = typeof query.de === "string" ? parseCoordinates(query.de) : null;
  const social = (a.social ?? {}) as Record<string, string>;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-zinc-500">{category}</p>
        <h1 className="text-3xl font-bold tracking-tight">{a.name}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          {[a.address, a.city, a.state].filter(Boolean).join(" · ") || "Endereço não informado pela fonte"} · {a.lat.toFixed(5)}, {a.lng.toFixed(5)}
        </p>
        {reference && (
          <p className="text-sm">{formatDistance(haversineMeters(reference, a))} em linha reta do ponto de referência da sua busca</p>
        )}
        <p className="text-sm">
          Confiabilidade dos dados: <strong>{confidenceLabel(Number(a.confidence))}</strong> · {VERIFICATION_LABELS[a.verification_status]} · última verificação {formatDateTime(a.last_checked_at)}
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {a.photo_url ? (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.photo_url} alt={`Foto de ${a.name}`} className="w-full rounded-lg object-cover" />
              <figcaption className="mt-1 text-xs text-zinc-500">
                Foto: {a.photo_author} · {a.photo_license} · <a href={a.photo_page_url ?? "#"} rel="noopener nofollow" target="_blank" className="underline">Wikimedia Commons</a>
              </figcaption>
            </figure>
          ) : (
            <p className="text-sm text-zinc-500">Sem fotos licenciadas para exibição.</p>
          )}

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
            <h2 className="mb-2 text-lg font-semibold">Visita</h2>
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

          <section>
            <h2 className="mb-2 text-lg font-semibold">Contato</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {a.phone && <li>Telefone: <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} className="underline">{a.phone}</a></li>}
              {a.website && <li>Site oficial: <a href={a.website} rel="noopener nofollow" target="_blank" className="break-all underline">{a.website}</a></li>}
              {Object.entries(social).map(([k, v]) => (
                <li key={k} className="capitalize">{k}: <a href={v.startsWith("http") ? v : `https://${k}.com/${v.replace(/^@/, "")}`} rel="noopener nofollow" target="_blank" className="underline">{v}</a></li>
              ))}
              {!a.phone && !a.website && !Object.keys(social).length && <li className="text-zinc-500">Nenhum contato informado pelas fontes.</li>}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-2">
          <div className="h-72"><PlaceMap id={a.id} name={a.name} lat={a.lat} lng={a.lng} /></div>
          <Link href={`/explorar?lat=${a.lat.toFixed(5)}&lng=${a.lng.toFixed(5)}&r=10&label=${encodeURIComponent(a.name)}`} className="text-sm text-emerald-700 underline dark:text-emerald-400">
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

      <section>
        <h2 className="mb-2 text-lg font-semibold">Fontes</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {sources?.map((s) => (
            <li key={s.id}>
              {(s.integrations as unknown as { name: string }).name} ({INFO_TYPE[s.info_type ?? ""] ?? s.info_type})
              {s.source_url && <> — <a href={s.source_url} rel="noopener nofollow" target="_blank" className="break-all underline">registro original</a></>}
              {" "}· {VERIFICATION_LABELS[s.verification_status]} · descoberto em {formatDateTime(s.discovered_at)} · última consulta {formatDateTime(s.last_checked_at)}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
