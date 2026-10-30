import { expect, test } from "vitest";
import { nightlyCap, parseIntent } from "./intent";
import { redactPersonalData } from "./redact";
import { groundPicks } from "./grounding";

const catalog = { types: ["pousada", "hotel"], amenities: ["piscina", "wifi"], categories: ["cachoeira", "mirante"] };

test("parseIntent descarta valores fora do catálogo e dos limites", () => {
  const i = parseIntent({
    destino: "Gramado", noites: 3, raio_km: 9999, hospedes: 2, orcamento_total_brl: 1500,
    tipos_hospedagem: ["pousada", "castelo"], comodidades: ["piscina", "piscina", "heliponto"],
    categorias_atracao: ["cachoeira", "balada"], preferencias: ["tranquilo"], data_entrada: "amanhã",
  }, catalog);
  expect(i).toMatchObject({
    destino: "Gramado", noites: 3, raio_km: null, hospedes: 2, data_entrada: null,
    tipos_hospedagem: ["pousada"], comodidades: ["piscina"], categorias_atracao: ["cachoeira"],
  });
});

test("parseIntent tolera resposta vazia ou quebrada", () => {
  expect(parseIntent(null, catalog)).toMatchObject({ destino: null, tipos_hospedagem: [], noites: null });
});

test("nightlyCap", () => {
  const base = parseIntent({}, catalog);
  expect(nightlyCap({ ...base, orcamento_total_brl: 1500, noites: 3 })).toMatchObject({ value: 500 });
  expect(nightlyCap({ ...base, orcamento_diaria_brl: 300, orcamento_total_brl: 1500, noites: 3 })).toEqual({ value: 300, assumption: null });
  expect(nightlyCap(base)).toBeNull();
});

test("redactPersonalData remove e-mail, telefone e CPF", () => {
  expect(redactPersonalData("sou ana@ex.com, fone (11) 98765-4321, cpf 123.456.789-09, ir a Paraty"))
    .toBe("sou [removido], fone [removido], cpf [removido], ir a Paraty");
});

test("groundPicks descarta ids inventados e motivos com preço que não existe nos dados", () => {
  const candidates = [{ id: "a", min_price: 300 }, { id: "b", min_price: null }];
  const picks = groundPicks(
    [{ id: "a", motivo: "Diária de R$ 300, dentro do orçamento" }, { id: "b", motivo: "Custa R$ 150 por noite" }, { id: "zzz", motivo: "Hotel inventado" }],
    candidates,
  );
  expect(picks).toEqual([
    { id: "a", motivo: "Diária de R$ 300, dentro do orçamento" },
    { id: "b", motivo: null },
  ]);
});
