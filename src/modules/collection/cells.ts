import type { BBox } from "@/integrations/types";
import type { LatLng } from "@/modules/geo/coords";

export const CELL_DEG = 0.25; // ~28 km: uma consulta Overpass leve por célula

const snap = (v: number) => Math.floor(v / CELL_DEG) * CELL_DEG;

export const cellId = (lat: number, lng: number) => `${snap(lat).toFixed(2)}_${snap(lng).toFixed(2)}`;

export function cellBBox(id: string): BBox {
  const [south, west] = id.split("_").map(Number);
  return { south, west, north: south + CELL_DEG, east: west + CELL_DEG };
}

// Células que cobrem o círculo, da mais próxima do centro para a mais distante.
export function cellsForCircle(center: LatLng, radiusKm: number): string[] {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  const cells: { id: string; d: number }[] = [];
  for (let lat = snap(center.lat - dLat); lat <= center.lat + dLat; lat += CELL_DEG) {
    for (let lng = snap(center.lng - dLng); lng <= center.lng + dLng; lng += CELL_DEG) {
      const cLat = lat + CELL_DEG / 2;
      const cLng = lng + CELL_DEG / 2;
      cells.push({ id: cellId(cLat, cLng), d: (cLat - center.lat) ** 2 + (cLng - center.lng) ** 2 });
    }
  }
  return cells.sort((a, b) => a.d - b.d).map((c) => c.id);
}
