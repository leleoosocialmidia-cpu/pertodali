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
