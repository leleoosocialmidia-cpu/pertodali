import { expect, test } from "vitest";
import { AUTO_MERGE, REVIEW, domainKey, matchScore, phoneKey, slugify } from "./dedup";

const base = { phoneA: null, phoneB: null, websiteA: null, websiteB: null };

test("mesmo nome no mesmo ponto: agrupa automaticamente", () => {
  expect(matchScore({ ...base, nameSimilarity: 1, distanceM: 10 }).score).toBeGreaterThanOrEqual(AUTO_MERGE);
});

test("nome parecido a 150 m sem outros sinais: vai para revisão", () => {
  const { score } = matchScore({ ...base, nameSimilarity: 0.7, distanceM: 150 });
  expect(score).toBeGreaterThanOrEqual(REVIEW);
  expect(score).toBeLessThan(AUTO_MERGE);
});

test("mesmo telefone e site confirmam mesmo com nome diferente", () => {
  const { score } = matchScore({
    nameSimilarity: 0.6, distanceM: 40,
    phoneA: "+55 (12) 3333-4444", phoneB: "12 33334444",
    websiteA: "https://www.pousada.com.br/reservas", websiteB: "pousada.com.br",
  });
  expect(score).toBeGreaterThanOrEqual(0.75);
});

test("telefones diferentes derrubam a pontuação de nomes iguais vizinhos", () => {
  const { score } = matchScore({ ...base, nameSimilarity: 0.9, distanceM: 80, phoneA: "1133334444", phoneB: "1155556666" });
  expect(score).toBeLessThan(AUTO_MERGE);
});

test("nomes diferentes: separados", () => {
  expect(matchScore({ ...base, nameSimilarity: 0.2, distanceM: 50 }).score).toBeLessThan(REVIEW);
});

test("chaves normalizadas", () => {
  expect(phoneKey("+55 12 3333-4444")).toBe("33334444");
  expect(phoneKey("123")).toBeNull();
  expect(domainKey("WWW.Hotel.com/x")).toBe("hotel.com");
  expect(slugify("Pousada São João — Centro!")).toBe("pousada-sao-joao-centro");
});
