import { describe, expect, it } from "vitest";
import { quoteMessage, whatsappUrl } from "./quote";

// Data fixa: os testes não podem vencer com o passar do tempo.
const today = new Date("2026-11-06T12:00:00Z");

describe("quoteMessage", () => {
  it("traz nome, datas brasileiras, noites e hóspedes", () => {
    const text = quoteMessage({ name: "Pousada Sol", checkIn: "2026-12-30", checkOut: "2027-01-02", guests: 2 }, today);
    expect(text).toContain("Pousada Sol");
    expect(text).toContain("30/12/2026");
    expect(text).toContain("02/01/2027");
    expect(text).toContain("3 noites");
    expect(text).toContain("2 hóspedes");
    expect(text).not.toMatch(/R\$/);
  });
  it("singular para 1 noite e 1 hóspede", () => {
    const text = quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-11", guests: 1 }, today);
    expect(text).toContain("1 noite)");
    expect(text).toContain("1 hóspede,");
  });
  it("recusa saída antes ou no dia da entrada, data inexistente e hóspedes inválidos", () => {
    expect(quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-09", guests: 2 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-10", guests: 2 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2027-02-30", checkOut: "2027-03-02", guests: 2 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "", checkOut: "2027-03-02", guests: 2 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-12", guests: 0 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-12", guests: 51 }, today)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-10", checkOut: "2026-11-12", guests: NaN }, today)).toBeNull();
  });
  it("recusa entrada antes de hoje no horário de Brasília", () => {
    // 01:00 UTC de 06/11 ainda é 05/11 em Brasília: entrar em 05/11 vale, em 04/11 não.
    const now = new Date("2026-11-06T01:00:00Z");
    expect(quoteMessage({ name: "X", checkIn: "2026-11-05", checkOut: "2026-11-06", guests: 2 }, now)).not.toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-04", checkOut: "2026-11-06", guests: 2 }, now)).toBeNull();
    expect(quoteMessage({ name: "X", checkIn: "2026-11-05", checkOut: "2026-11-06", guests: 50 }, now)).not.toBeNull();
  });
});

describe("whatsappUrl", () => {
  it("normaliza para 55DDDNUMERO", () => {
    expect(whatsappUrl("+55 (48) 99999-1234", "oi")).toBe("https://wa.me/5548999991234?text=oi");
    expect(whatsappUrl("(48) 99999-1234", "oi")).toBe("https://wa.me/5548999991234?text=oi");
    expect(whatsappUrl("48 3222-1234", "oi")).toBe("https://wa.me/554832221234?text=oi");
    // DDD 55 (Santa Maria/RS) sem código do país não pode ser confundido com o +55
    expect(whatsappUrl("(55) 3222-1234", "oi")).toBe("https://wa.me/555532221234?text=oi");
    expect(whatsappUrl("0 48 99999-1234", "oi")).toBe("https://wa.me/5548999991234?text=oi");
  });
  it("recusa número curto ou vazio", () => {
    expect(whatsappUrl("3222-1234", "oi")).toBeNull();
    expect(whatsappUrl("", "oi")).toBeNull();
  });
  it("codifica o texto", () => {
    expect(whatsappUrl("48999991234", "Olá & até 10/12?")).toBe(`https://wa.me/5548999991234?text=${encodeURIComponent("Olá & até 10/12?")}`);
  });
});
