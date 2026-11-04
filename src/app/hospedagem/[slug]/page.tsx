import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDateTime } from "@/lib/format";
import { confidenceLabel, VERIFICATION_LABELS } from "@/lib/verification";
import { PlaceMap } from "@/components/PlaceMap";
import { ListingGallery, PlaceDetails, PlacePhoto } from "@/components/PlaceMedia";
import { ListingEditor } from "@/components/ListingEditor";
import { ListingPhotosManager } from "@/components/ListingPhotosManager";
import { getCurrentUser } from "@/lib/auth/user";
import { PlaceTools } from "@/components/user/PlaceTools";
import { Reviews } from "@/components/user/Reviews";

const BASIS: Record<string, string> = { diaria: "por diária", total: "total", pessoa: "por pessoa", mensal: "por mês", temporada: "por temporada" };

export default function Page({ params }: PageProps<"/hospedagem/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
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
    supabase.from("accommodation_amenities").select("amenity_id, verification_status, amenities(label)").eq("accommodation_id", a.id),
    supabase.from("source_records").select("id, source_url, verification_status, discovered_at, last_checked_at, integrations(name)").eq("accommodation_id", a.id),
    supabase.from("accommodation_offers").select("id, integration_id, url, price, currency, price_basis, check_in, check_out, guests, taxes_included, fees, conditions, verification_status, last_checked_at, integrations(name)").eq("accommodation_id", a.id).order("price", { nullsFirst: false }),
    // Afiliados só ficam ligados com modelo de link cadastrado (regra do painel admin).
    supabase.from("integrations").select("id, name").eq("kind", "affiliate_link").eq("enabled", true),
    supabase.from("accommodation_photos").select("id, url").eq("accommodation_id", a.id).order("position").order("created_at"),
    getCurrentUser(),
  ]);
  const canManage = !!user && (user.role === "admin" || user.id === a.owner_id);
  const claimable = !a.owner_id && !a.merged_into && a.moderation === "publicado";
  const allAmenities = canManage ? (await supabase.from("amenities").select("id, label").order("label")).data ?? [] : [];
  const ownerOffer = offers?.find((o) => o.integration_id === "owner");

  const point = { lat: a.lat, lng: a.lng };
  const typeLabel = (a.accommodation_types as unknown as { label: string } | null)?.label;
  const social = (a.social ?? {}) as Record<string, string>;
  const searchName = encodeURIComponent([a.name, a.city].filter(Boolean).join(" "));

  const priced = (offers ?? []).filter((o) => o.price != null);
  const best = priced[0]; // ofertas já vêm ordenadas por preço
  const h2 = "mb-4 text-2xl";

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        {a.merged_into && <p className="text-sm text-amber-700">Este registro foi agrupado com outro estabelecimento.</p>}
        {a.moderation === "pendente" && (
          <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Cadastro em análise: só você o vê até a aprovação.
          </p>
        )}
        {typeLabel && <p className="self-start rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{typeLabel}</p>}
        <h1 className="text-4xl leading-tight sm:text-5xl">{a.name}</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">{[a.address, a.city, a.state].filter(Boolean).join(" · ") || "Endereço não informado pela fonte"}</p>
        <ul className="flex flex-wrap gap-2 text-sm">
          {a.rating != null && <li className="rounded-full border border-zinc-200 px-3 py-1 dark:border-zinc-800">★ {Number(a.rating).toLocaleString("pt-BR")} <span className="text-zinc-500">({a.rating_count} avaliações)</span></li>}
          <li className="rounded-full border border-zinc-200 px-3 py-1 dark:border-zinc-800">Confiabilidade <strong>{confidenceLabel(Number(a.confidence))}</strong></li>
          <li className="rounded-full border border-zinc-200 px-3 py-1 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">{VERIFICATION_LABELS[a.verification_status]} · consulta {formatDateTime(a.last_checked_at)}</li>
        </ul>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <div className="flex flex-col gap-4">
            {photos?.length ? <ListingGallery name={a.name} photos={photos} /> : <PlacePhoto place={a} kind="hospedagem" label={(a.accommodation_types as unknown as { label: string } | null)?.label} />}
            {canManage && <ListingPhotosManager accommodationId={a.id} photos={photos ?? []} />}
            {canManage && (
              <ListingEditor
                place={{ id: a.id, phone: a.phone, website: a.website, description: a.description, max_guests: a.max_guests, price: ownerOffer?.price == null ? null : Number(ownerOffer.price), conditions: ownerOffer?.conditions ?? null }}
                amenities={allAmenities} selected={amenities?.map((m) => m.amenity_id) ?? []}
              />
            )}
            {claimable && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                É o responsável por este lugar? <Link href={`/reivindicar/${a.slug}`} className="font-medium text-emerald-700 underline dark:text-emerald-400">Reivindique este cadastro</Link>: é grátis, e você passa a enviar fotos, preço e contatos.
              </p>
            )}
          </div>

          {a.description && (
            <section>
              <p className="whitespace-pre-line text-lg leading-relaxed">{a.description}</p>
              {a.description_source === "wikipedia" && a.wikipedia_url && (
                <p className="mt-2 text-xs text-zinc-500">Fonte: Wikipédia (CC BY-SA 4.0) · <a href={a.wikipedia_url} rel="noopener" target="_blank" className="underline">artigo completo</a></p>
              )}
            </section>
          )}

          <section>
            <h2 className={h2}>Comodidades</h2>
            {amenities?.length ? (
              <ul className="flex flex-wrap gap-2">
                {amenities.map((m, i) => (
                  <li key={i} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" title={VERIFICATION_LABELS[m.verification_status]}>
                    {(m.amenities as unknown as { label: string }).label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">Nenhuma comodidade informada pelas fontes.</p>
            )}
          </section>

          <PlaceDetails details={a.details as Record<string, string> | null} />

          <section id="precos" className="scroll-mt-24">
            <h2 className={h2}>Preços encontrados</h2>
            {offers?.length ? (
              <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-900">
                    <tr><th className="px-4 py-3 font-medium">Fonte</th><th className="px-4 font-medium">Preço</th><th className="px-4 font-medium">Condições</th><th className="px-4 font-medium">Situação</th><th className="px-4 font-medium">Consulta</th></tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                    {offers.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">{(o.integrations as unknown as { name: string }).name}</td>
                        <td className="px-4">
                          {o.price != null ? <><strong>{formatBRL(Number(o.price))}</strong> {BASIS[o.price_basis ?? ""]}</> : "—"}
                          {o.url && <> · <a href={`/ir?t=oferta&id=${o.id}`} rel="noopener nofollow" target="_blank" className="underline">{o.price != null ? "ver" : "ver preço no site"}</a></>}
                        </td>
                        <td className="px-4">
                          {[o.check_in && o.check_out && `${o.check_in} a ${o.check_out}`, o.guests && `${o.guests} hóspede(s)`,
                            o.taxes_included === true ? "taxas incluídas" : o.taxes_included === false ? "taxas à parte" : null,
                            o.fees != null && `taxas ${formatBRL(Number(o.fees))}`, o.conditions].filter(Boolean).join(" · ") || "—"}
                        </td>
                        <td className="px-4">{VERIFICATION_LABELS[o.verification_status]}</td>
                        <td className="px-4">{formatDateTime(o.last_checked_at)}</td>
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

          <div className="grid gap-8 md:grid-cols-2">
            <Suspense fallback={null}>
              <PlaceTools kind="accommodation" id={a.id} back={`/hospedagem/${slug}`} />
            </Suspense>
            <Suspense fallback={null}>
              <Reviews kind="accommodation" id={a.id} />
            </Suspense>
          </div>

          <section>
            <h2 className={h2}>Fontes</h2>
            <ul className="flex flex-col gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              {sources?.map((s) => (
                <li key={s.id}>
                  <span className="font-medium text-foreground">{(s.integrations as unknown as { name: string }).name}</span>
                  {s.source_url && <> — <a href={s.source_url} rel="noopener nofollow" target="_blank" className="break-all underline">registro original</a></>}
                  {" "}· {VERIFICATION_LABELS[s.verification_status]} · descoberto em {formatDateTime(s.discovered_at)} · última consulta {formatDateTime(s.last_checked_at)}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_8px_30px_-16px_rgb(28_26_23/0.25)] dark:border-zinc-800 dark:bg-zinc-900">
            {best ? (
              <>
                <p className="text-sm text-zinc-500">A partir de</p>
                <p className="font-display text-3xl font-semibold text-amber-700 dark:text-amber-400">{formatBRL(Number(best.price))} <span className="font-sans text-sm font-normal text-zinc-500">{BASIS[best.price_basis ?? ""]}</span></p>
                <p className="mt-1 text-xs text-zinc-500">{(best.integrations as unknown as { name: string }).name} · {formatDateTime(best.last_checked_at)}</p>
                <a href="#precos" className="mt-3 inline-block text-sm font-medium text-emerald-700 underline dark:text-emerald-400">Ver todos os preços</a>
              </>
            ) : (
              <p className="text-sm text-zinc-500">Nenhum preço informado por fonte autorizada. Consulte direto com o estabelecimento.</p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              {a.phone && <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} className="rounded-xl bg-amber-700 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-amber-800 hover:shadow-md">Ligar · {a.phone}</a>}
              {a.website && <a href={a.website} rel="noopener nofollow" target="_blank" className="rounded-xl border border-zinc-300 px-4 py-2.5 text-center text-sm font-semibold hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">Site oficial</a>}
              {Object.entries(social).map(([k, v]) => (
                <a key={k} href={v.startsWith("http") ? v : `https://${k}.com/${v.replace(/^@/, "")}`} rel="noopener nofollow" target="_blank" className="text-center text-sm capitalize text-zinc-600 underline dark:text-zinc-400">{k}</a>
              ))}
              {!a.phone && !a.website && !Object.keys(social).length && <p className="text-sm text-zinc-500">Nenhum contato informado pelas fontes.</p>}
            </div>
          </div>
          <div className="h-56 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800"><PlaceMap id={a.id} name={a.name} lat={point.lat} lng={point.lng} /></div>
          <div className="flex flex-col gap-1 text-sm">
            <Link href={`/explorar?lat=${point.lat.toFixed(5)}&lng=${point.lng.toFixed(5)}&r=10&label=${encodeURIComponent(a.name)}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
              Explorar arredores →
            </Link>
            <Link href={`/roteiro?lat=${point.lat.toFixed(5)}&lng=${point.lng.toFixed(5)}&dias=2&label=${encodeURIComponent(a.name)}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
              Montar roteiro a partir daqui →
            </Link>
          </div>
        </aside>
      </div>
    </article>
  );
}
