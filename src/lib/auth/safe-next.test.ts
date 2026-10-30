import { expect, test } from "vitest";
import { safeNext } from "./safe-next";

test("aceita caminho interno", () => {
  expect(safeNext("/conta/favoritos")).toBe("/conta/favoritos");
});

test.each([null, undefined, "", "https://mal.com", "//mal.com", "/\\mal.com", "conta"])(
  "rejeita %s",
  (value) => {
    expect(safeNext(value)).toBe("/conta");
  },
);
