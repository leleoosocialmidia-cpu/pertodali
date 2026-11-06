import { expect, test } from "vitest";
import { safeNext } from "./safe-next";

test("aceita caminho interno", () => {
  expect(safeNext("/conta/favoritos")).toBe("/conta/favoritos");
});

test.each([null, undefined, "", "https://mal.com", "//mal.com", "/\\mal.com", "conta", "/\t/mal.com", "/conta\\..\\x", "/a\nb", "/a\x00"])(
  "rejeita %s",
  (value) => {
    expect(safeNext(value)).toBe("/conta");
  },
);
