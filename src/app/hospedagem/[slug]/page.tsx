import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDateTime } from "@/lib/format";
import { confidenceLabel, VERIFICATION_LABELS } from "@/lib/verification";
import { PlaceMap } from "@/components/PlaceMap";
import { ListingGallery, PlaceDetails, PlacePhoto } from "@/components/PlaceMedia";
import { ListingPhotosManager } from "@/components/ListingPhotosManager";
import { getCurrentUser } from "@/lib/auth/user";
import { PlaceTools } from "@/components/user/PlaceTools";
import { Reviews } from "@/components/user/Reviews";

const BASIS: Record<string, string> = { diaria: "por diária", total: "total", pessoa: "por pessoa", mensal: "por mês", temporada: "por temporada" };

export default function Page({ params }: PageProps<"/hospedagem/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Accommodation params={params} />
      </Suspense>
    </main>
  );
}

async function Accommodation({ params }: Pick<PageProps<"/hospedagem/[slug]">, "params">) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: a } = await supabase
    .from("accommodations")
    .select("id, slug, name, owner_id, description, address, city, state, phone, website, social, rating, rating_count, max_guests, bedrooms, beds, confidence, verification_status, moderation, merged_into, last_checked_at, lat, lng, photo_url, photo_page_url, photo_author, photo_license, description_source, wikipedia_url, details, accommodation_types(label)")
    .eq("slug", slug)
    .maybeSingle();
  if (!a) notFound();

  const [{ data: amenities }, { data: sources }, { data: offers }, { data: partners }, { data: photos }, user] = await Promise.all([
    supabase.from("accommodation_amenities").select("verification_status, amenities(label)").eq("accommodation_id", a.id),
    supabase.from("source_records").select("id, source_url, verification_status, discovered_at, last_checked_at, integrations(name)").eq("accommodation_id", a.id),
    supabase.from("accommodation_offers").select("id, url, price, currency, price_basis, check_in, check_out, guests, taxes_included, fees, conditions, verification_status, last_checked_at, integrations(name)").eq("accommodation_id", a.id).order("price", { nullsFirst: false }),
    // Afiliados só ficam ligados com modelo de link cadastrado (regra do painel admin).
    supabase.from("integrations").select("id, name").eq("kind", "affiliate_link").eq("enabled", true),
    supabase.from("accommodation_photos").select("id, url").eq("accommodation_id", a.id).order("position").order("created_at"),
    getCurrentUser(),
  ]);
  const canManagePhotos = !!user && (user.role === "admin" || user.id === a.owner_id);

  const point = { lat: a.lat, lng: a.lng };
  const typeLabel = (a.accommodation_types as unknown as { label: string } | null)?.label;
  const social = (a.social ?? {}) as Record<string, string>;
  const searchName = encodeURIComponent([a.name, a.city].filter(Boolean).join(" "));

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        {a.merged_into && <p className="text-sm text-amber-700">Este registro foi agrupado com outro estabelecimento.</p>}
        {a.moderation === "pendente" && (
          <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Cadastro em análise: só você o vê até a aprovação.
          </p>
        )}
        <p className="text-sm text-zinc-500">{typeLabel}</p>
        <h1 className="text-3xl font-bold tracking-tight">{a.name}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">{[a.address, a.city, a.state].filter(Boolean).join(" · ") || "Endereço não informado pela fonte"}</p>
        <p className="text-sm">
          {a.rating != null && <>Nota dos usuários: <strong>{Number(a.rating).toLocaleString("pt-BR")}</strong> ({a.rating_count}) · </>}
          Confiabilidade dos dados: <strong>{confidenceLabel(Number(a.confidence))}</strong> · {VERIFICATION_LABELS[a.verification_status]} · última consulta {formatDateTime(a.last_checked_at)}
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {photos?.length ? <ListingGallery name={a.name} photos={photos} /> : <PlacePhoto place={a} />}
          {canManagePhotos && <ListingPhotosManager accommodationId={a.id} photos={photos ?? []} />}
          {a.description && (
            <section>
              <p className="whitespace-pre-line">{a.description}</p>
              {a.description_source === "wikipedia" && a.wikipedia_url && (
                <p className="mt-1 text-xs text-zinc-500">Fonte: Wikipédia (CC BY-SA 4.0) · <a href={a.wikipedia_url} rel="noopener" target="_blank" className="underline">artigo completo</a></p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-2 text-lg font-semibold">Comodidades</h2>
            {amenities?.length ? (
              <ul className="flex flex-wrap gap-2">
                {amenities.map((m, i) => (
                  <li key={i} className="rounded-full bg-zinc-100 px-3 py-1 text-sm dark:bg-zinc-800" title={VERIFICATION_LABELS[m.verification_status]}>
                    {(m.amenities as unknown as { label: string }).label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">Nenhuma comodidade informada pelas fontes.</p>
            )}
          </section>

          <PlaceDetails details={a.details as Record<string, string> | null} />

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
          <div className="h-72"><PlaceMap id={a.id} name={a.name} lat={point.lat} lng={point.lng} /></div>
          <Link href={`/explorar?lat=${point.lat.toFixed(5)}&lng=${point.lng.toFixed(5)}&r=10&label=${encodeURIComponent(a.name)}`} className="text-sm text-emerald-700 underline dark:text-emerald-400">
            Explorar arredores desta hospedagem
          </Link>
          <Link href={`/roteiro?lat=${point.lat.toFixed(5)}&lng=${point.lng.toFixed(5)}&dias=2&label=${encodeURIComponent(a.name)}`} className="text-sm text-emerald-700 underline dark:text-emerald-400">
            Montar roteiro a partir daqui
          </Link>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Preços encontrados</h2>
        {offers?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-zinc-500">
                <tr><th className="py-2 pr-4">Fonte</th><th className="pr-4">Preço</th><th className="pr-4">Condições</th><th className="pr-4">Situação</th><th>Consulta</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {offers.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 pr-4">{(o.integrations as unknown as { name: string }).name}</td>
                    <td className="pr-4">
                      {o.price != null ? <><strong>{formatBRL(Number(o.price))}</strong> {BASIS[o.price_basis ?? ""]}</> : "—"}
                      {o.url && <> · <a href={`/ir?t=oferta&id=${o.id}`} rel="noopener nofollow" target="_blank" className="underline">{o.price != null ? "ver" : "ver preço no site"}</a></>}
                    </td>
                    <td className="pr-4">
                      {[o.check_in && o.check_out && `${o.check_in} a ${o.check_out}`, o.guests && `${o.guests} hóspede(s)`,
                        o.taxes_included === true ? "taxas incluídas" : o.taxes_included === false ? "taxas à parte" : null,
                        o.fees != null && `taxas ${formatBRL(Number(o.fees))}`, o.conditions].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="pr-4">{VERIFICATION_LABELS[o.verification_status]}</td>
                    <td>{formatDateTime(o.last_checked_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Nenhuma fonte autorizada informou preços ainda.</p>
        )}
        {a.moderation === "publicado" && !a.merged_into && !!partners?.length && (
          <p className="mt-3 text-sm">
            Consultar em parceiros:{" "}
            {partners.map((pt, i) => (
              <span key={pt.id}>{i > 0 && " · "}<a href={`/ir?t=afiliado&id=${a.id}&f=${pt.id}`} rel="noopener nofollow sponsored" target="_blank" className="underline">{pt.name}</a></span>
            ))}
            <span className="text-zinc-500"> (links de parceiro: o PertoDali pode receber comissão, sem custo extra para você; preço não consultado por nós)</span>
          </p>
        )}
        <p className="mt-3 text-sm">
          Procurar em outros sites:{" "}
          <a className="underline" rel="noopener nofollow" target="_blank" href={`https://www.booking.com/searchresults.pt-br.html?ss=${searchName}`}>Booking.com</a> ·{" "}
          <a className="underline" rel="noopener nofollow" target="_blank" href={`https://www.google.com/search?q=${searchName}`}>Google</a>
          <span className="text-zinc-500"> (links de busca comuns, sem preço consultado por nós)</span>
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Suspense fallback={null}>
          <PlaceTools kind="accommodation" id={a.id} back={`/hospedagem/${slug}`} />
        </Suspense>
        <Suspense fallback={null}>
          <Reviews kind="accommodation" id={a.id} />
        </Suspense>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Fontes</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {sources?.map((s) => (
            <li key={s.id}>
              {(s.integrations as unknown as { name: string }).name}
              {s.source_url && <> — <a href={s.source_url} rel="noopener nofollow" target="_blank" className="break-all underline">registro original</a></>}
              {" "}· {VERIFICATION_LABELS[s.verification_status]} · descoberto em {formatDateTime(s.discovered_at)} · última consulta {formatDateTime(s.last_checked_at)}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
