import { expect, test } from "vitest";
import { featureToElement, normalizeOsm, sameOsmData, toUf } from "./normalize";

test("normaliza um nó de pousada com comodidades e contato", () => {
  const r = normalizeOsm({
    type: "node",
    id: 42,
    lat: -22.74,
    lon: -45.59,
    tags: {
      tourism: "guest_house",
      name: "Pousada Bela Vista",
      "addr:street": "Rua das Flores",
      "addr:housenumber": "10",
      "addr:city": "Campos do Jordão",
      "addr:state": "São Paulo",
      phone: "+55 12 3333-4444",
      website: "belavista.com.br",
      internet_access: "wlan",
      swimming_pool: "yes",
      parking: "no",
      "contact:instagram": "https://instagram.com/belavista",
    },
  });
  expect(r).toMatchObject({
    externalId: "node/42",
    sourceUrl: "https://www.openstreetmap.org/node/42",
    typeId: "pousada",
    address: "Rua das Flores, 10",
    city: "Campos do Jordão",
    state: "SP",
    website: "https://belavista.com.br",
    amenities: ["piscina", "wifi"],
    social: { instagram: "https://instagram.com/belavista" },
  });
});

test("usa o centro de áreas e o nome para refinar o tipo", () => {
  const r = normalizeOsm({ type: "way", id: 7, center: { lat: -3, lon: -38 }, tags: { tourism: "hotel", name: "Hotel Fazenda Recanto" } });
  expect(r).toMatchObject({ lat: -3, lng: -38, typeId: "hotel_fazenda", externalId: "way/7" });
});

test("descarta registros sem nome ou sem posição", () => {
  expect(normalizeOsm({ type: "node", id: 1, lat: 0, lon: 0, tags: { tourism: "hotel" } })).toBeNull();
  expect(normalizeOsm({ type: "relation", id: 2, tags: { tourism: "hotel", name: "X" } })).toBeNull();
});

test("toUf", () => {
  expect(toUf("RJ")).toBe("RJ");
  expect(toUf("Espírito Santo")).toBe("ES");
  expect(toUf("XX")).toBeNull();
  expect(toUf(undefined)).toBeNull();
});

test("converte feição do osmium para o formato do Overpass", () => {
  const el = featureToElement({
    properties: { "@type": "way", "@id": 42, tourism: "hotel", name: "Hotel X", stars: 3 },
    geometry: { type: "Polygon", coordinates: [[[-45, -22], [-44, -22], [-44, -23], [-45, -22]]] },
  });
  expect(el).toEqual({ type: "way", id: 42, center: { lat: -22.5, lon: -44.5 }, tags: { tourism: "hotel", name: "Hotel X", stars: "3" } });
  expect(featureToElement({ properties: { "@type": "area", "@id": 1 }, geometry: { type: "Point", coordinates: [0, 0] } })).toBeNull();
});

test("reconhece lugar sem mudança mesmo vindo do Overpass (lat/lon) e do osmium (center)", () => {
  const overpass = { type: "node" as const, id: 1, lat: -22.123456, lon: -45.1, tags: { name: "X", tourism: "hotel" } };
  const osmium = { type: "node" as const, id: 1, center: { lat: -22.12346, lon: -45.1 }, tags: { tourism: "hotel", name: "X" } };
  expect(sameOsmData(overpass, osmium)).toBe(true);
  expect(sameOsmData(overpass, { ...osmium, tags: { tourism: "hotel", name: "Y" } })).toBe(false);
  expect(sameOsmData(overpass, { ...osmium, center: { lat: -22.2, lon: -45.1 } })).toBe(false);
  expect(sameOsmData(null, osmium)).toBe(false);
});
