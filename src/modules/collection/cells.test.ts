import { expect, test } from "vitest";
import { cellBBox, cellId, cellsForCircle } from "./cells";

test("cellId alinha ao canto sudoeste da grade de 0,25°", () => {
  expect(cellId(-23.55, -46.63)).toBe("-23.75_-46.75");
  expect(cellId(0.1, 0.1)).toBe("0.00_0.00");
});

test("cellBBox", () => {
  expect(cellBBox("-23.75_-46.75")).toEqual({ south: -23.75, west: -46.75, north: -23.5, east: -46.5 });
});

test("cellsForCircle começa pela célula do centro e cobre o raio", () => {
  const cells = cellsForCircle({ lat: -23.55, lng: -46.63 }, 10);
  expect(cells[0]).toBe("-23.75_-46.75");
  expect(cells.length).toBeGreaterThanOrEqual(2);
  expect(cells.length).toBeLessThanOrEqual(9);
  expect(new Set(cells).size).toBe(cells.length);
});
