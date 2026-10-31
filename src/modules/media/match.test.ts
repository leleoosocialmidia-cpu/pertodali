import { describe, expect, it } from "vitest";
import { fileMatches, labelMatches, nameTokens } from "./match";

describe("nameTokens", () => {
  it("ignora acentos, tipo de estabelecimento e artigos", () => {
    expect([...nameTokens("Pousada da Pedra do Baú")]).toEqual(["pedra", "bau"]);
  });
});

describe("labelMatches", () => {
  it("aceita o mesmo nome com outro tipo", () => {
    expect(labelMatches("Hotel Toriba", "Toriba")).toBe(true);
    expect(labelMatches("Pedra do Baú", "Pedra do Baú")).toBe(true);
  });
  it("aceita nome mais completo quando há 2+ palavras em comum", () => {
    expect(labelMatches("Palácio Boa Vista", "Palácio Boa Vista (Campos do Jordão)")).toBe(true);
  });
  it("recusa uma palavra genérica em comum", () => {
    expect(labelMatches("Pousada Serra", "Serra da Mantiqueira")).toBe(false);
    expect(labelMatches("Pousada", "Hotel")).toBe(false);
  });
});

describe("fileMatches", () => {
  it("aceita arquivo que cita o lugar", () => {
    expect(fileMatches("Pedra do Baú", "File:Pedra do Baú - Campos do Jordão.jpg")).toBe(true);
    expect(fileMatches("Abernéssia", "File:Abernéssia, Campos do Jordão - SP, Brazil - panoramio.jpg")).toBe(true);
  });
  it("recusa arquivo genérico da cidade ou palavra curta isolada", () => {
    expect(fileMatches("Pousada Baú", "File:Praça em Campos do Jordão SP,BR - panoramio.jpg")).toBe(false);
    expect(fileMatches("Chalé Sol", "File:Sol nascente.jpg")).toBe(false);
    expect(fileMatches("Hotel", "File:Hotel.jpg")).toBe(false);
  });
});
