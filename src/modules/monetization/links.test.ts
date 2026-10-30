import { describe, expect, it } from "vitest";
import { affiliateUrl, isBot, isHttpsUrl } from "./links";

describe("affiliateUrl", () => {
  it("preenche e codifica os placeholders", () => {
    expect(affiliateUrl("https://parceiro.exemplo/busca?aid=1&ss={busca}", { name: "Pousada Sol & Mar", city: "Paraty" }))
      .toBe("https://parceiro.exemplo/busca?aid=1&ss=Pousada%20Sol%20%26%20Mar%20Paraty");
  });
  it("cidade ausente vira vazio", () => {
    expect(affiliateUrl("https://p.exemplo/?n={nome}&c={cidade}", { name: "Chalé" })).toBe("https://p.exemplo/?n=Chal%C3%A9&c=");
  });
  it("não deixa o valor trocar o domínio", () => {
    expect(affiliateUrl("https://p.exemplo/{nome}", { name: "@evil.com/x" })).toBe("https://p.exemplo/%40evil.com%2Fx");
  });
  it("recusa modelo sem https", () => {
    expect(affiliateUrl("http://p.exemplo/?q={busca}", { name: "x" })).toBeNull();
    expect(affiliateUrl("javascript:alert(1)//{busca}", { name: "x" })).toBeNull();
    expect(isHttpsUrl("nada")).toBe(false);
  });
});

describe("isBot", () => {
  it("separa robôs de navegadores", () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/140")).toBe(false);
  });
});
