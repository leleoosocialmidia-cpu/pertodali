import { placeDetails } from "@/lib/place-details";

type Photo = { name: string; photo_url: string | null; photo_page_url: string | null; photo_author: string | null; photo_license: string | null };

// Foto livre do Wikimedia Commons, sempre com autor, licença e link (exigência das licenças CC).
export function PlacePhoto({ place }: { place: Photo }) {
  if (!place.photo_url) return <p className="text-sm text-zinc-500">Ainda não encontramos foto com licença livre deste lugar.</p>;
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={place.photo_url} alt={`Foto de ${place.name}`} className="max-h-[28rem] w-full rounded-lg object-cover" />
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
      <h2 className="mb-2 text-lg font-semibold">Mais informações</h2>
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
