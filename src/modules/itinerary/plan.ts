import { haversineMeters, type LatLng } from "@/modules/geo/coords";

// Tempo médio de permanência por categoria (minutos). Estimativa editorial, exibida como tal.
const VISIT_MIN: Record<string, number> = {
  cachoeira: 120, praia: 180, trilha: 180, parque_natural: 150, pico: 120, caverna: 90, rio_lago: 90,
  mirante: 45, museu: 90, arte: 60, historico: 60, monumento: 30, religioso: 30, cultural: 60,
  parque: 60, diversao: 240, zoologico: 150, restaurante: 90, bar_cafe: 45, rural: 120,
};
const DEFAULT_VISIT = 60;
const ROAD_FACTOR = 1.4;   // estradas não são linha reta
const SPEED_KMH = 35;      // média conservadora em cidades turísticas e serras
const DAY_START = 9 * 60;  // 09:00
const DAY_END = 18 * 60;   // 18:00

export type PlaceInput = LatLng & { id: string; name: string; category: string; priority?: number };

export type Stop<T> = { place: T; arrive: string; leave: string; travelMin: number; travelKm: number; visitMin: number };
export type DayPlan<T> = { day: number; stops: Stop<T>[]; returnKm: number; totalKm: number };

export const visitMinutes = (category: string) => VISIT_MIN[category] ?? DEFAULT_VISIT;

export function travel(a: LatLng, b: LatLng) {
  const km = (haversineMeters(a, b) / 1000) * ROAD_FACTOR;
  return { km, min: Math.ceil((km / SPEED_KMH) * 60) };
}

const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// Vizinho mais próximo a partir da hospedagem, dia a dia, respeitando 09:00–18:00 com volta incluída.
// A prioridade (ex.: lugar conhecido) encurta a distância "percebida": 9 km com prioridade 3 pesa como 2,25 km.
export function planItinerary<T extends PlaceInput>(start: LatLng, places: T[], days: number): { days: DayPlan<T>[]; leftover: T[] } {
  const pending = [...places];
  const plans: DayPlan<T>[] = [];

  for (let day = 1; day <= days; day++) {
    let here: LatLng = start;
    let now = DAY_START;
    let km = 0;
    const stops: Stop<T>[] = [];

    for (;;) {
      let best: { i: number; t: { km: number; min: number }; leave: number; score: number } | null = null;
      for (let i = 0; i < pending.length; i++) {
        const t = travel(here, pending[i]);
        const leave = now + t.min + visitMinutes(pending[i].category);
        if (leave + travel(pending[i], start).min > DAY_END) continue;
        const score = t.km / (1 + (pending[i].priority ?? 0));
        if (!best || score < best.score) best = { i, t, leave, score };
      }
      if (!best) break;
      const [place] = pending.splice(best.i, 1);
      stops.push({ place, arrive: clock(now + best.t.min), leave: clock(best.leave), travelMin: best.t.min, travelKm: Math.round(best.t.km * 10) / 10, visitMin: visitMinutes(place.category) });
      km += best.t.km;
      now = best.leave;
      here = place;
    }

    const back = stops.length ? travel(here, start).km : 0;
    plans.push({ day, stops, returnKm: Math.round(back * 10) / 10, totalKm: Math.round((km + back) * 10) / 10 });
  }
  return { days: plans, leftover: pending };
}

// O OSM às vezes tem o mesmo lugar duas vezes (ex.: mirante e pico com o mesmo nome); mantém o primeiro.
export function dedupeByName<T extends PlaceInput>(places: T[], withinMeters = 500): T[] {
  const kept: T[] = [];
  for (const p of places) {
    const key = p.name.trim().toLowerCase();
    if (!kept.some((k) => k.name.trim().toLowerCase() === key && haversineMeters(k, p) <= withinMeters)) kept.push(p);
  }
  return kept;
}

// Dia montado pelo usuário: mantém todas as escolhas, ordena pelo vizinho mais próximo e avisa se passar das 18:00.
export function scheduleDay<T extends PlaceInput>(start: LatLng, day: number, places: T[]): DayPlan<T> & { endsAt: string; late: boolean } {
  const pending = [...places];
  const stops: Stop<T>[] = [];
  let here: LatLng = start;
  let now = DAY_START;
  let km = 0;
  while (pending.length) {
    let i = 0;
    for (let j = 1; j < pending.length; j++) if (haversineMeters(here, pending[j]) < haversineMeters(here, pending[i])) i = j;
    const [place] = pending.splice(i, 1);
    const t = travel(here, place);
    const leave = now + t.min + visitMinutes(place.category);
    stops.push({ place, arrive: clock(now + t.min), leave: clock(leave), travelMin: t.min, travelKm: Math.round(t.km * 10) / 10, visitMin: visitMinutes(place.category) });
    km += t.km;
    now = leave;
    here = place;
  }
  const back = stops.length ? travel(here, start) : { km: 0, min: 0 };
  const end = stops.length ? now + back.min : DAY_START;
  return { day, stops, returnKm: Math.round(back.km * 10) / 10, totalKm: Math.round((km + back.km) * 10) / 10, endsAt: clock(end), late: end > DAY_END };
}
