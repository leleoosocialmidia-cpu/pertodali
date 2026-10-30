import { expect, test } from "vitest";
import { rateLimit } from "./rate-limit";

test("bloqueia acima do limite e libera na próxima janela", () => {
  const t = 1_000;
  expect(rateLimit("ip-a", 2, 60_000, t)).toBe(true);
  expect(rateLimit("ip-a", 2, 60_000, t)).toBe(true);
  expect(rateLimit("ip-a", 2, 60_000, t)).toBe(false);
  expect(rateLimit("ip-b", 2, 60_000, t)).toBe(true);
  expect(rateLimit("ip-a", 2, 60_000, t + 60_000)).toBe(true);
});
