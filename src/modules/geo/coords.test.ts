import { describe, expect, test } from "vitest";
import { circlePolygon, formatDistance, haversineMeters, openingHoursPtBr, parseCoordinates } from "./coords";

describe("parseCoordinates", () => {
  test.each([
    ["-23.5505, -46.6333", { lat: -23.5505, lng: -46.6333 }],
    ["-23,5505 -46,6333", { lat: -23.5505, lng: -46.6333 }],
    ["-23.5505;-46.6333", { lat: -23.5505, lng: -46.6333 }],
    ["  -3.7 -38.5 ", { lat: -3.7, lng: -38.5 }],
  ])("%s", (text, expected) => expect(parseCoordinates(text)).toEqual(expected));

  test.each(["São Paulo", "95, 10", "-23.5", "10, 200", ""])("rejeita %s", (text) =>
    expect(parseCoordinates(text)).toBeNull(),
  );
});

test("formatDistance", () => {
  expect(formatDistance(850)).toBe("850 m");
  expect(formatDistance(12_340)).toBe("12,3 km");
});

test("circlePolygon fica a ~raio do centro", () => {
  const ring = circlePolygon({ lat: -23.55, lng: -46.63 }, 10);
  expect(ring).toHaveLength(65);
  expect(ring[0]).toEqual(ring[64]);
  // Ponto norte: 10 km ≈ 0,0899° de latitude
  expect(ring[0][1] + 23.55).toBeCloseTo(0.0899, 3);
});

test("haversineMeters: Sé → Paulista ≈ 2,7 km", () => {
  const m = haversineMeters({ lat: -23.5505, lng: -46.6333 }, { lat: -23.563, lng: -46.656 });
  expect(m).toBeGreaterThan(2600);
  expect(m).toBeLessThan(2800);
});

test("openingHoursPtBr", () => {
  expect(openingHoursPtBr("Tu-Su 09:00-17:00; Mo off")).toBe("ter-dom 09:00-17:00; seg fechado");
});
