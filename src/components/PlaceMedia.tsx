import { ViewTransition } from "react";
import { placeDetails } from "@/lib/place-details";
import { NoPhoto } from "./NoPhoto";

// P1. Mesmo nome que a foto do card no Explorar (Explorer.tsx): a foto "vira" a da página na navegação.
const photoTransition = (id: string) => `foto-${id}`;

type Photo = { name: string; photo_url: string | null; photo_page_url: string | null; photo_author: string | null; photo_license: string | null };

// Foto livre do Wikimedia Commons, sempre com autor, licença e link (exigência das licenças CC).
export function PlacePhoto({ place, kind, category, label, id }: { place: Photo; kind: "hospedagem" | "atracao"; category?: string | null; label?: string; id?: string }) {
  if (!place.photo_url) {
    // Sem foto livre: ilustração do tipo e, em atrações, o caminho para quem fotografou o lugar (hospedagens têm a reivindicação).
    return (
      <figure className="flex flex-col gap-2">
        <NoPhoto kind={kind} category={category} label={label} size="large" />
        {kind === "atracao" && <figcaption className="text-xs text-zinc-500">
          <>Tem uma foto sua deste lugar? Publique no <a href="https://commons.wikimedia.org/wiki/Special:UploadWizard?uselang=pt-br" rel="noopener" target="_blank" className="underline">Wikimedia Commons</a> com licença livre e a localização: ela passa a aparecer aqui.</>
        </figcaption>}
      </figure>
    );
  }
  return (
    <figure>
      <ViewTransition name={id ? photoTransition(id) : undefined} share={id ? "morph" : undefined} default="none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={place.photo_url} alt={`Foto de ${place.name}`} className="max-h-[30rem] w-full rounded-2xl object-cover" />
      </ViewTransition>
      <figcaption className="mt-1 text-xs text-zinc-500">
        Foto: {place.photo_author} · {place.photo_license} ·{" "}
        <a href={place.photo_page_url ?? "#"} rel="noopener nofollow" target="_blank" className="underline">Wikimedia Commons</a>
      </figcaption>
    </figure>
  );
}

export function PlaceDetails({ details }: { details: Record<string, string> | null }) {
  const rows = placeDetails(details);
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="mb-4 text-2xl">Mais informações</h2>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-zinc-500">{r.label}</dt>
            <dd className="break-words">{r.email ? <a href={`mailto:${r.value}`} className="underline">{r.value}</a> : r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-xs text-zinc-500">Fonte: OpenStreetMap (não verificado). Confirme com o estabelecimento.</p>
    </section>
  );
}

// Miniatura ao lado do nome do lugar (foto livre; crédito na página do lugar). Sem foto, não ocupa espaço.
export function Thumb({ url, size = 48 }: { url: string | null | undefined; size?: 48 | 64 }) {
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" width={size} height={size} className={`${size === 64 ? "h-16 w-16" : "h-12 w-12"} shrink-0 rounded-md object-cover`} />;
}

// Fotos enviadas pelo próprio estabelecimento: a primeira em destaque, as demais em grade.
export function ListingGallery({ name, photos, id }: { name: string; photos: { id: string; url: string }[]; id?: string }) {
  const [cover, ...rest] = photos;
  return (
    <figure className="flex flex-col gap-2">
      <ViewTransition name={id ? photoTransition(id) : undefined} share={id ? "morph" : undefined} default="none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover.url} alt={`Foto de ${name}`} className="max-h-[30rem] w-full rounded-2xl object-cover" />
      </ViewTransition>
      {!!rest.length && (
        <div className="grid grid-cols-4 gap-2">
          {rest.map((p, i) => (
            <a key={p.id} href={p.url} target="_blank" rel="noopener" aria-label={`Abrir foto ${i + 2} de ${name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" className="aspect-square w-full rounded-md object-cover transition hover:opacity-90" />
            </a>
          ))}
        </div>
      )}
      <figcaption className="text-xs text-zinc-500">Fotos enviadas pelo estabelecimento.</figcaption>
    </figure>
  );
}
