import type { AttractionSource, BBox, NormalizedAttraction } from "../types";
import { toUf, type OverpassElement } from "./normalize";
import { overpass } from "./overpass";

// Ordem importa: a primeira regra que casar define a categoria (natural/histórico antes de tourism=attraction).
const RULES: [key: string, values: string[] | "*", category: string][] = [
  ["natural", ["waterfall"], "cachoeira"],
  ["waterway", ["waterfall"], "cachoeira"],
  ["natural", ["beach"], "praia"],
  ["natural", ["peak"], "pico"],
  ["natural", ["cave_entrance"], "caverna"],
  ["natural", ["spring", "hot_spring"], "rio_lago"],
  ["route", ["hiking"], "trilha"],
  ["tourism", ["viewpoint"], "mirante"],
  ["tourism", ["museum"], "museu"],
  ["tourism", ["gallery", "artwork"], "arte"],
  ["tourism", ["theme_park"], "diversao"],
  ["leisure", ["water_park"], "diversao"],
  ["tourism", ["zoo", "aquarium"], "zoologico"],
  ["leisure", ["nature_reserve"], "parque_natural"],
  ["boundary", ["protected_area", "national_park"], "parque_natural"],
  ["leisure", ["park"], "parque"],
  ["historic", ["monument", "memorial"], "monumento"],
  ["man_made", ["monument"], "monumento"],
  ["historic", "*", "historico"],
  ["amenity", ["place_of_worship"], "religioso"],
  ["amenity", ["arts_centre", "theatre", "events_venue", "community_centre", "library", "sambadrome"], "cultural"],
  ["amenity", ["restaurant"], "restaurante"],
  ["amenity", ["cafe", "bar", "pub"], "bar_cafe"],
  ["tourism", ["picnic_site"], "natureza"],
  ["landuse", ["farm"], "rural"],
  ["tourism", "*", "outro"],
];

export function categorize(tags: Record<string, string>): string {
  for (const [key, values, category] of RULES) {
    const v = tags[key];
    if (v && (values === "*" || values.includes(v))) return category;
  }
  return "outro";
}

function feeOf(t: Record<string, string>): "gratuito" | "pago" | null {
  if (t.fee === "no") return "gratuito";
  if (t.fee === "yes" || t.charge) return "pago";
  return null;
}

export function normalizeOsmAttraction(el: OverpassElement): NormalizedAttraction | null {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const name = t["name:pt"] ?? t.name;
  if (!name || lat === undefined || lng === undefined) return null;

  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ");
  const website = t.website ?? t["contact:website"] ?? t.url ?? null;
  const social: Record<string, string> = {};
  if (t["contact:instagram"]) social.instagram = t["contact:instagram"];
  if (t["contact:facebook"]) social.facebook = t["contact:facebook"];

  return {
    integrationId: "osm",
    externalId: `${el.type}/${el.id}`,
    sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    name: name.trim(),
    categoryId: categorize(t),
    lat,
    lng,
    address: street || null,
    city: t["addr:city"] ?? null,
    state: toUf(t["addr:state"]),
    phone: t.phone ?? t["contact:phone"] ?? null,
    website: website && !/^https?:\/\//i.test(website) ? `https://${website}` : website,
    description: t.description ?? null,
    openingHours: t.opening_hours ?? null,
    fee: feeOf(t),
    feeText: t.charge ?? null,
    wikidataId: /^Q\d+$/.test(t.wikidata ?? "") ? t.wikidata : null,
    social,
    raw: el,
  };
}

// Restaurantes, bares e templos só entram com Wikidata (relevância turística); senão uma cidade grande
// traria milhares de registros por célula e estouraria o banco gratuito.
// Mesma regra na consulta Overpass (por região) e no filtro da varredura nacional (arquivo do Brasil).
const FILTERS: [key: string, values: string[], needsWikidata: boolean][] = [
  ["tourism", ["attraction", "viewpoint", "museum", "gallery", "theme_park", "zoo", "aquarium", "picnic_site"], false],
  ["natural", ["waterfall", "beach", "peak", "cave_entrance", "spring", "hot_spring"], false],
  ["waterway", ["waterfall"], false],
  ["leisure", ["park", "nature_reserve", "water_park"], false],
  ["boundary", ["protected_area", "national_park"], false],
  ["historic", ["monument", "castle", "fort", "ruins", "archaeological_site", "manor"], false],
  ["historic", ["memorial"], true],
  ["amenity", ["place_of_worship", "restaurant", "cafe", "bar", "pub"], true],
];

export const isTouristAttraction = (t: Record<string, string>) =>
  !!t.name && FILTERS.some(([key, values, wiki]) => values.includes(t[key]) && (!wiki || !!t.wikidata));

// Para o osmium (varredura nacional): pré-filtro amplo; o refinamento é isTouristAttraction.
export const OSMIUM_ATTRACTION_FILTERS = [...new Map(FILTERS.map(([k]) => [k, FILTERS.filter((f) => f[0] === k).flatMap((f) => f[1])])).entries()]
  .map(([k, values]) => `nwr/${k}=${values.join(",")}`);

const query = (b: BBox) => {
  const bb = `${b.south},${b.west},${b.north},${b.east}`;
  const lines = FILTERS.map(([key, values, wiki]) => `nwr["${key}"~"^(${values.join("|")})$"]["name"]${wiki ? '["wikidata"]' : ""}(${bb});`);
  return `[out:json][timeout:90];(
${lines.join("\n")}
relation["route"="hiking"]["name"](${bb});
);out center tags;`;
};

export const osmAttractions: AttractionSource = {
  id: "osm",
  enabled: () => true,
  async fetchAttractions(bbox) {
    return (await overpass(query(bbox))).map(normalizeOsmAttraction).filter((r) => r !== null);
  },
};
