import { describe, expect, test } from "vitest";
import { mapLayer, MARKERS, showsKind } from "./map-kinds";

describe("mapLayer", () => {
  test.each(["hospedagens", "atracoes"])("aceita %s", (v) => expect(mapLayer.parse(v)).toBe(v));
  test.each([undefined, "", "ambos", "HOSPEDAGENS", ["hospedagens", "atracoes"]])("trata %j como ambos", (v) =>
    expect(mapLayer.parse(v)).toBeUndefined(),
  );
});

describe("showsKind", () => {
  test("ambos mostra os dois tipos", () => {
    expect(showsKind(undefined, "accommodation")).toBe(true);
    expect(showsKind(undefined, "attraction")).toBe(true);
  });
  test("filtra por tipo", () => {
    expect(showsKind("hospedagens", "accommodation")).toBe(true);
    expect(showsKind("hospedagens", "attraction")).toBe(false);
    expect(showsKind("atracoes", "attraction")).toBe(true);
    expect(showsKind("atracoes", "accommodation")).toBe(false);
  });
});

test("hospedagem e atração diferem na cor e na forma", () => {
  expect(MARKERS.accommodation).toMatchObject({ color: "#b45309", shape: "circle" });
  expect(MARKERS.attraction).toMatchObject({ color: "#047857", shape: "diamond" });
});
