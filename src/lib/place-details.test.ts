import { describe, expect, it } from "vitest";
import { placeDetails } from "./place-details";

describe("placeDetails", () => {
  it("traduz valores e formata números", () => {
    expect(placeDetails({ internet_access: "wlan", "internet_access:fee": "customers", stars: "3", ele: "2050", wheelchair: "limited" })).toEqual([
      { label: "Estrelas", value: "3 ★" },
      { label: "Internet", value: "Wi-Fi" },
      { label: "Custo da internet", value: "Gratuita para hóspedes/clientes" },
      { label: "Acessível a cadeirantes", value: "Parcialmente" },
      { label: "Altitude", value: "2.050 m" },
    ]);
  });
  it("e-mail válido vira link; inválido e chaves desconhecidas são ignorados", () => {
    expect(placeDetails({ "contact:email": "reservas@pousada.com.br", foo: "bar" })).toEqual([{ label: "E-mail", value: "reservas@pousada.com.br", email: true }]);
    expect(placeDetails({ email: "javascript:alert(1)" })).toEqual([]);
  });
  it("mantém valor desconhecido como veio da fonte", () => {
    expect(placeDetails({ check_in: "14:00" })).toEqual([{ label: "Check-in", value: "14:00" }]);
  });
  it("aceita ausência de detalhes", () => {
    expect(placeDetails(null)).toEqual([]);
  });
});
