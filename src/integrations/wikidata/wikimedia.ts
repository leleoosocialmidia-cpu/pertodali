// Wikidata (CC0), Wikipédia (CC BY-SA) e Wikimedia Commons (licença por arquivo).
// Política de User-Agent: https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy
// O endereço público do site serve de contato (o Overpass recusa "vercel.app", por isso este UA é só do Wikimedia).
const SITE = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "ambiente de testes";
const USER_AGENT = `PertoDali/0.1 (${SITE}) bot`;

export type WikidataEntity = { id: string; label: string | null; description: string | null; image: string | null; website: string | null; ptwikiTitle: string | null };
export type CommonsPhoto = { url: string; pageUrl: string; author: string; license: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Pausa entre requisições e novas tentativas curtas em 429/503. Se o servidor pedir pausa longa,
// a execução para (erro) e o trabalho continua na próxima coleta, sem estourar o tempo da função.
async function get<T>(url: string, attempt = 0): Promise<T> {
  await sleep(1000);
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
  if ((res.status === 429 || res.status === 503) && attempt < 2) {
    const retryAfter = Number(res.headers.get("retry-after"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2000 * 2 ** attempt;
    if (wait <= 10_000) {
      await sleep(wait);
      return get<T>(url, attempt + 1);
    }
  }
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return res.json() as Promise<T>;
}

const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

export const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

// Só exibimos fotos com licença livre que permite uso comercial (sem NC/ND); o resto vira apenas link.
export const isFreeLicense = (license: string) =>
  /^(cc0|cc[ -]by(-sa)?\b|public domain|pd\b|pd-)/i.test(license.trim()) && !/\bn[cd]\b/i.test(license);

type Claim = { mainsnak: { datavalue?: { value: unknown } } };
const firstString = (claims: Claim[] | undefined) => {
  const v = claims?.[0]?.mainsnak.datavalue?.value;
  return typeof v === "string" ? v : null;
};

export async function fetchEntities(ids: string[]): Promise<Map<string, WikidataEntity>> {
  const out = new Map<string, WikidataEntity>();
  for (const batch of chunks(ids, 50)) {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions|claims|sitelinks&languages=pt|en&sitefilter=ptwiki&ids=${batch.join("|")}`;
    const data = await get<{ entities: Record<string, { labels?: { pt?: { value: string }; en?: { value: string } }; descriptions?: { pt?: { value: string } }; claims?: Record<string, Claim[]>; sitelinks?: { ptwiki?: { title: string } }; missing?: string }> }>(url);
    for (const [id, e] of Object.entries(data.entities)) {
      if (e.missing !== undefined) continue;
      out.set(id, {
        id,
        label: e.labels?.pt?.value ?? e.labels?.en?.value ?? null,
        description: e.descriptions?.pt?.value ?? null,
        image: firstString(e.claims?.P18),
        website: firstString(e.claims?.P856),
        ptwikiTitle: e.sitelinks?.ptwiki?.title ?? null,
      });
    }
  }
  return out;
}

export async function fetchCommonsPhotos(files: string[]): Promise<Map<string, CommonsPhoto>> {
  const out = new Map<string, CommonsPhoto>();
  for (const batch of chunks(files, 50)) {
    const titles = batch.map((f) => `File:${f}`).join("|");
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&iiextmetadatafilter=LicenseShortName|Artist&titles=${encodeURIComponent(titles)}`;
    const data = await get<{ query?: { normalized?: { from: string; to: string }[]; pages: { title: string; imageinfo?: { thumburl: string; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] }[] } }>(url);
    const original = new Map((data.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const page of data.query?.pages ?? []) {
      const info = page.imageinfo?.[0];
      const license = info?.extmetadata?.LicenseShortName?.value ?? "";
      if (!info || !isFreeLicense(license)) continue;
      const file = (original.get(page.title) ?? page.title).replace(/^File:/, "");
      out.set(file, {
        url: info.thumburl.split("?")[0],
        pageUrl: info.descriptionurl,
        author: stripHtml(info.extmetadata?.Artist?.value ?? "") || "Autor não informado",
        license,
      });
    }
  }
  return out;
}

export async function fetchWikipediaExtracts(titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const batch of chunks(titles, 20)) {
    const url = `https://pt.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts&exintro=1&explaintext=1&exsentences=3&exlimit=20&titles=${encodeURIComponent(batch.join("|"))}`;
    const data = await get<{ query?: { normalized?: { from: string; to: string }[]; pages: { title: string; extract?: string }[] } }>(url);
    const original = new Map((data.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of data.query?.pages ?? []) if (p.extract) out.set(original.get(p.title) ?? p.title, p.extract.trim());
  }
  return out;
}

export type GeoHit = { title: string; lat: number; lon: number };

// Itens (Wikidata) ou arquivos (Commons, namespace 6) com coordenadas num raio de até 10 km.
// shortcut: no máximo 500 resultados por consulta; em áreas muito densas alguns ficam de fora.
export async function geosearch(site: "wikidata" | "commons", lat: number, lng: number, radiusM = 10_000): Promise<GeoHit[]> {
  const host = site === "wikidata" ? "www.wikidata.org" : "commons.wikimedia.org";
  const url = `https://${host}/w/api.php?action=query&format=json&list=geosearch&gscoord=${lat}%7C${lng}&gsradius=${radiusM}&gslimit=500${site === "commons" ? "&gsnamespace=6" : ""}`;
  const data = await get<{ query?: { geosearch: GeoHit[] } }>(url);
  return data.query?.geosearch ?? [];
}
