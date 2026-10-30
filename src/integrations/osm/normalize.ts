import type { NormalizedAccommodation } from "../types";

export type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const TOURISM_TYPE: Record<string, string> = {
  hotel: "hotel",
  guest_house: "pousada",
  hostel: "hostel",
  motel: "motel",
  apartment: "apartamento",
  chalet: "chale",
  camp_site: "camping",
  caravan_site: "trailer_motorhome",
  alpine_hut: "cabana",
  wilderness_hut: "cabana",
};

// O nome costuma ser mais específico que a tag (ex.: hotel "Resort X", guest_house "Chalés Y").
const NAME_TYPE: [RegExp, string][] = [
  [/\bresort\b/i, "resort"],
  [/hotel[- ]fazenda|\bfazenda\b/i, "hotel_fazenda"],
  [/\bchal[eé]s?\b/i, "chale"],
  [/\bcabanas?\b/i, "cabana"],
  [/\bcamping\b/i, "camping"],
  [/\bpousada\b/i, "pousada"],
  [/\bhostel\b|\balbergue\b/i, "hostel"],
];

const UF: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE", "distrito federal": "DF",
  "espirito santo": "ES", goias: "GO", maranhao: "MA", "mato grosso": "MT", "mato grosso do sul": "MS",
  "minas gerais": "MG", para: "PA", paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI",
  "rio de janeiro": "RJ", "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR",
  "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function toUf(state: string | undefined): string | null {
  if (!state) return null;
  if (/^[A-Za-z]{2}$/.test(state.trim())) {
    const uf = state.trim().toUpperCase();
    return Object.values(UF).includes(uf) ? uf : null;
  }
  return UF[fold(state)] ?? null;
}

function typeOf(tags: Record<string, string>) {
  const name = tags.name ?? "";
  for (const [re, type] of NAME_TYPE) if (re.test(name)) return type;
  return TOURISM_TYPE[tags.tourism] ?? "outro";
}

const yes = (v?: string) => v !== undefined && v !== "no" && v !== "none";

function amenitiesOf(t: Record<string, string>) {
  const list: string[] = [];
  if (yes(t.swimming_pool) || yes(t["leisure:swimming_pool"])) list.push("piscina");
  if (t.internet_access && ["wlan", "yes", "wifi"].includes(t.internet_access)) list.push("wifi");
  if (yes(t.parking)) list.push("estacionamento");
  if (yes(t.breakfast)) list.push("cafe_manha");
  if (yes(t.air_conditioning)) list.push("ar_condicionado");
  if (t.pets === "yes" || t.dog === "yes") list.push("aceita_animais");
  return list;
}

function websiteOf(t: Record<string, string>) {
  const url = t.website ?? t["contact:website"] ?? t.url;
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function normalizeOsm(el: OverpassElement): NormalizedAccommodation | null {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  // Sem nome não há como o usuário identificar o lugar nem deduplicar com segurança.
  if (!t.name || lat === undefined || lng === undefined) return null;

  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ");
  const address = [street, t["addr:suburb"]].filter(Boolean).join(" - ") || null;
  const social: Record<string, string> = {};
  if (t["contact:instagram"]) social.instagram = t["contact:instagram"];
  if (t["contact:facebook"]) social.facebook = t["contact:facebook"];

  return {
    integrationId: "osm",
    externalId: `${el.type}/${el.id}`,
    sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    name: t.name.trim(),
    typeId: typeOf(t),
    lat,
    lng,
    address,
    city: t["addr:city"] ?? null,
    state: toUf(t["addr:state"]),
    phone: t.phone ?? t["contact:phone"] ?? null,
    website: websiteOf(t),
    description: t.description ?? null,
    social,
    amenities: amenitiesOf(t),
    raw: el,
  };
}
