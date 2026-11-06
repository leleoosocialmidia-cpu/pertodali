import { describe, expect, it } from "vitest";
import { offerStatusLabel, priceFreshness } from "./verification";

const now = new Date("2026-11-05T15:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 864e5).toISOString();

describe("priceFreshness", () => {
  it("conta dias e marca como vencido só depois de 30", () => {
    expect(priceFreshness(daysAgo(0), now)).toEqual({ label: "conferido hoje", stale: false });
    expect(priceFreshness(daysAgo(1), now)).toEqual({ label: "conferido há 1 dia", stale: false });
    expect(priceFreshness(daysAgo(30), now)).toEqual({ label: "conferido há 30 dias", stale: false });
    expect(priceFreshness(daysAgo(31), now)).toEqual({ label: "conferido há 31 dias", stale: true });
  });
  it("usa o dia de Brasília: 23h de ontem ainda é ontem", () => {
    expect(priceFreshness("2026-11-05T02:00:00Z", now).label).toBe("conferido há 1 dia");
  });
  it("sem data, não diz que foi conferido", () => {
    expect(priceFreshness(null, now)).toEqual({ label: "data da consulta desconhecida", stale: true });
  });
});

describe("offerStatusLabel", () => {
  it("preço vencido nunca aparece como confirmado", () => {
    expect(offerStatusLabel("confirmado_fonte", true)).toBe("A confirmar (consulta antiga)");
    expect(offerStatusLabel("site_oficial", true)).toBe("A confirmar (consulta antiga)");
  });
  it("mantém o status quando o preço é recente ou o status já é negativo", () => {
    expect(offerStatusLabel("confirmado_fonte", false)).toBe("Confirmado pela fonte");
    expect(offerStatusLabel("indisponivel", true)).toBe("Indisponível");
  });
});
