import { expect, test } from "vitest";
import { dedupeByName, planItinerary, scheduleDay, travel } from "./plan";

const hotel = { lat: -22.74, lng: -45.59 };
const p = (id: string, lat: number, lng: number, category = "mirante") => ({ id, name: id, category, lat, lng });

test("ordena pelo vizinho mais próximo e calcula horários", () => {
  const { days, leftover } = planItinerary(hotel, [p("longe", -22.80, -45.59), p("perto", -22.745, -45.59), p("meio", -22.77, -45.59)], 1);
  expect(days[0].stops.map((s) => s.place.id)).toEqual(["perto", "meio", "longe"]);
  expect(days[0].stops[0].arrive).toBe("09:02"); // ~0,8 km por estrada a 35 km/h
  expect(leftover).toEqual([]);
  expect(days[0].totalKm).toBeGreaterThan(days[0].returnKm);
});

test("não passa das 18:00 e distribui o restante nos dias seguintes", () => {
  const trails = Array.from({ length: 5 }, (_, i) => p(`trilha${i}`, -22.74 - i * 0.01, -45.59, "trilha")); // 3 h cada
  const { days, leftover } = planItinerary(hotel, trails, 2);
  expect(days[0].stops.length).toBe(2);
  expect(days[1].stops.length).toBe(2);
  expect(leftover.length).toBe(1);
  for (const d of days) for (const s of d.stops) expect(s.leave <= "18:00").toBe(true);
});

test("lugar inalcançável no dia fica de fora", () => {
  const { days, leftover } = planItinerary(hotel, [p("outro-estado", -15.8, -47.9)], 1);
  expect(days[0].stops).toEqual([]);
  expect(leftover.map((l) => l.id)).toEqual(["outro-estado"]);
});

test("travel aplica fator de estrada sobre a linha reta", () => {
  const t = travel(hotel, { lat: -22.83, lng: -45.59 }); // ~10 km em linha reta
  expect(t.km).toBeGreaterThan(13.5);
  expect(t.km).toBeLessThan(14.5);
});

test("prioridade traz um lugar conhecido mais distante antes de um próximo sem destaque", () => {
  const famoso = { ...p("famoso", -22.80, -45.59), priority: 3 };    // ~9 km
  const comum = p("comum", -22.76, -45.59);                           // ~3 km
  const { days } = planItinerary(hotel, [comum, famoso], 1);
  expect(days[0].stops[0].place.id).toBe("famoso");
});

test("dedupeByName remove o mesmo nome a menos de 500 m", () => {
  const list = [p("Morro do Elefante", -22.74, -45.59), p("morro do elefante", -22.7409, -45.59, "pico"), p("Morro do Elefante", -22.9, -45.59)];
  expect(dedupeByName(list)).toHaveLength(2);
});

test("dia montado à mão mantém tudo, ordena e avisa quando passa das 18:00", () => {
  const trails = Array.from({ length: 3 }, (_, i) => p(`trilha${i}`, -22.74 - (2 - i) * 0.01, -45.59, "trilha"));
  const d = scheduleDay(hotel, 1, trails);
  expect(d.stops.map((s) => s.place.id)).toEqual(["trilha2", "trilha1", "trilha0"]);
  expect(d.late).toBe(true);
  const ok = scheduleDay(hotel, 2, [p("mirante", -22.745, -45.59)]);
  expect(ok.late).toBe(false);
  expect(scheduleDay(hotel, 3, []).endsAt).toBe("09:00");
});
