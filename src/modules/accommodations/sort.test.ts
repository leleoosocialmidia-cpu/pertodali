import { expect, test } from "vitest";
import { sortAccommodations } from "./sort";

const items = [
  { id: "a", distance_m: 300, min_price: 400, rating: 4.5, confidence: 0.6, discovered_at: "2026-10-01" },
  { id: "b", distance_m: 100, min_price: null, rating: null, confidence: 0.6, discovered_at: "2026-10-20" },
  { id: "c", distance_m: 200, min_price: 200, rating: 4.0, confidence: 0.9, discovered_at: null },
];
const ids = (s: Parameters<typeof sortAccommodations>[1]) => sortAccommodations(items, s).map((i) => i.id);

test("ordenações", () => {
  expect(ids("distancia")).toEqual(["b", "c", "a"]);
  expect(ids("preco")).toEqual(["c", "a", "b"]);          // sem preço vai para o fim
  expect(ids("avaliacao")).toEqual(["a", "c", "b"]);
  expect(ids("custo_beneficio")).toEqual(["c", "a", "b"]); // 4/200 > 4,5/400
  expect(ids("relevancia")).toEqual(["c", "b", "a"]);
  expect(ids("recentes")).toEqual(["b", "a", "c"]);
});
