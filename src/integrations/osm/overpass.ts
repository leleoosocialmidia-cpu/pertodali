import type { AccommodationSource, BBox } from "../types";
import { normalizeOsm, type OverpassElement } from "./normalize";

const ENDPOINT = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";
const USER_AGENT = process.env.GEOCODER_USER_AGENT || "PertoDali/0.1 (ambiente de testes)";

export const TOURISM = "hotel|guest_house|hostel|motel|apartment|chalet|camp_site|caravan_site|alpine_hut|wilderness_hut";

// Etiqueta do Overpass: ~10 mil consultas/dia e 1 GB/dia por usuário; 429/504 = tentar mais tarde.
// https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
export async function overpass(query: string): Promise<OverpassElement[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  const data = (await res.json()) as { elements: OverpassElement[]; remark?: string };
  if (data.remark?.includes("runtime error")) throw new Error(`overpass: ${data.remark}`);
  return data.elements;
}

const bboxStr = (b: BBox) => `${b.south},${b.west},${b.north},${b.east}`;

export const osmAccommodations: AccommodationSource = {
  id: "osm",
  enabled: () => true,
  async fetchAccommodations(bbox) {
    const q = `[out:json][timeout:60];nwr["tourism"~"^(${TOURISM})$"](${bboxStr(bbox)});out center tags;`;
    return (await overpass(q)).map(normalizeOsm).filter((r) => r !== null);
  },
};
