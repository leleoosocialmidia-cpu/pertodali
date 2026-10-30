export type LatLng = { lat: number; lng: number };

export const RADIUS_OPTIONS_KM = [5, 10, 25, 50, 100, 150, 200] as const;
export const DEFAULT_RADIUS_KM = 50;
export const MAX_RADIUS_KM = 500;

export function isValidLatLng({ lat, lng }: LatLng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

// Aceita "-23.55, -46.63", "-23,55 -46,63" (vírgula decimal) ou "-23.55;-46.63". Ordem: latitude, longitude.
export function parseCoordinates(text: string): LatLng | null {
  const m = text.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const point = { lat: Number(m[1].replace(",", ".")), lng: Number(m[2].replace(",", ".")) };
  return isValidLatLng(point) ? point : null;
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;
}

// Polígono aproximando um círculo geodésico, para desenhar o raio no mapa.
export function circlePolygon({ lat, lng }: LatLng, radiusKm: number, steps = 64): [number, number][] {
  const R = 6371;
  const d = radiusKm / R;
  const φ1 = (lat * Math.PI) / 180;
  const λ1 = (lng * Math.PI) / 180;
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const θ = (2 * Math.PI * i) / steps;
    const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
    const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
    ring.push([(λ2 * 180) / Math.PI, (φ2 * 180) / Math.PI]);
  }
  return ring;
}

// Distância geodésica (haversine) em metros, para exibir distância de um ponto de referência.
export function haversineMeters(a: LatLng, b: LatLng) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(toRad(b.lat - a.lat) / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371_000 * Math.asin(Math.sqrt(h));
}

const DAYS: Record<string, string> = { Mo: "seg", Tu: "ter", We: "qua", Th: "qui", Fr: "sex", Sa: "sáb", Su: "dom", PH: "feriados", off: "fechado" };

// Tradução simples do formato opening_hours do OSM; o texto original continua disponível.
export const openingHoursPtBr = (oh: string) => oh.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (d) => DAYS[d]).replace(/;\s*/g, "; ");
