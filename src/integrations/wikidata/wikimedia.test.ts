import { expect, test } from "vitest";
import { isFreeLicense, parseCommonsHint, stripHtml } from "./wikimedia";

test("isFreeLicense", () => {
  for (const l of ["CC BY-SA 4.0", "CC BY 2.0", "CC0", "Public domain", "PD-old", "CC BY-SA 3.0 de"]) expect(isFreeLicense(l)).toBe(true);
  for (const l of ["", "Fair use", "All rights reserved", "CC BY-NC 2.0", "CC BY-NC-SA 4.0", "CC BY-ND 4.0"]) expect(isFreeLicense(l)).toBe(false);
});

test("stripHtml remove marcação (o autor vem em HTML do Commons)", () => {
  expect(stripHtml('<bdi><a href="x"><span title="Photographer">Arne  Müseler</span></a></bdi>')).toBe("Arne Müseler");
  expect(stripHtml("<script>alert(1)</script>Ana")).toBe("alert(1)Ana");
});

test("entende as formas de indicar foto do Commons no OSM", () => {
  expect(parseCommonsHint("File:Pedra do Baú.jpg")).toEqual({ file: "Pedra do Baú.jpg" });
  expect(parseCommonsHint("Category:Pico do Itapeva")).toEqual({ category: "Pico do Itapeva" });
  expect(parseCommonsHint("https://upload.wikimedia.org/wikipedia/commons/a/ab/Cachoeira_X.jpg")).toEqual({ file: "Cachoeira X.jpg" });
  expect(parseCommonsHint("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Cachoeira_X.jpg/800px-Cachoeira_X.jpg")).toEqual({ file: "Cachoeira X.jpg" });
  expect(parseCommonsHint("https://commons.wikimedia.org/wiki/File:Igreja_Matriz%C3%A3.jpg")).toEqual({ file: "Igreja Matrizã.jpg" });
  expect(parseCommonsHint("https://example.com/foto.jpg")).toBeNull();
});
