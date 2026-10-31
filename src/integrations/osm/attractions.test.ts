import { expect, test } from "vitest";
import { OSMIUM_ATTRACTION_FILTERS, categorize, isTouristAttraction, normalizeOsmAttraction } from "./attractions";

test.each([
  [{ natural: "waterfall", tourism: "attraction" }, "cachoeira"],
  [{ tourism: "viewpoint" }, "mirante"],
  [{ tourism: "museum" }, "museu"],
  [{ leisure: "park" }, "parque"],
  [{ boundary: "protected_area" }, "parque_natural"],
  [{ historic: "ruins", tourism: "attraction" }, "historico"],
  [{ amenity: "place_of_worship" }, "religioso"],
  [{ route: "hiking" }, "trilha"],
  [{ tourism: "attraction", man_made: "monument", landmark: "1" }, "monumento"], // Cristo Redentor
  [{ tourism: "attraction", historic: "aqueduct" }, "historico"],
  [{ tourism: "attraction", amenity: "theatre" }, "cultural"],
  [{ tourism: "attraction" }, "outro"],
  [{ shop: "bakery" }, "outro"],
])("categorize %o → %s", (tags, expected) => expect(categorize(tags)).toBe(expected));

test("normaliza atração com horário, entrada e Wikidata", () => {
  const r = normalizeOsmAttraction({
    type: "way", id: 9, center: { lat: -22.7, lon: -45.6 },
    tags: { natural: "waterfall", name: "Cachoeira X", "name:pt": "Cachoeira do X", opening_hours: "Tu-Su 08:00-17:00", fee: "yes", charge: "R$ 20", wikidata: "Q123" },
  });
  expect(r).toMatchObject({ name: "Cachoeira do X", categoryId: "cachoeira", openingHours: "Tu-Su 08:00-17:00", fee: "pago", feeText: "R$ 20", wikidataId: "Q123", externalId: "way/9" });
});

test("wikidata inválido é ignorado e fee=no vira gratuito", () => {
  const r = normalizeOsmAttraction({ type: "node", id: 1, lat: 0, lon: 0, tags: { tourism: "viewpoint", name: "M", fee: "no", wikidata: "abc" } });
  expect(r).toMatchObject({ fee: "gratuito", wikidataId: null });
});

test("filtro da varredura nacional segue a mesma regra da consulta por região", () => {
  expect(isTouristAttraction({ natural: "waterfall", name: "Cachoeira X" })).toBe(true);
  expect(isTouristAttraction({ natural: "waterfall" })).toBe(false); // sem nome
  expect(isTouristAttraction({ amenity: "restaurant", name: "Bar do Zé" })).toBe(false); // sem Wikidata
  expect(isTouristAttraction({ amenity: "restaurant", name: "Famoso", wikidata: "Q1" })).toBe(true);
  expect(isTouristAttraction({ historic: "memorial", name: "Placa" })).toBe(false);
  expect(OSMIUM_ATTRACTION_FILTERS).toContain("nwr/historic=monument,castle,fort,ruins,archaeological_site,manor,memorial");
});
