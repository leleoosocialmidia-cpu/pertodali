import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NormalizedAttraction } from "@/integrations/types";

vi.mock("server-only", () => ({}));
const { ingestAttractions } = await import("./ingest");

// Banco falso só com o que o caminho de criação usa; o slug é único como em `attractions_slug_key`.
function fakeDb(attractions: { id: string; slug: string }[], sources: { attraction_id: string }[]) {
  const save = (row: { slug: string }, upsert: boolean) => {
    const old = attractions.find((a) => a.slug === row.slug);
    if (old && !upsert) return { data: null, error: new Error('duplicate key value violates unique constraint "attractions_slug_key"') };
    if (old) return { data: { id: Object.assign(old, row).id }, error: null };
    const created = { ...row, id: `novo-${attractions.length}` };
    attractions.push(created);
    return { data: { id: created.id }, error: null };
  };
  return {
    from: (table: string) => table === "source_records"
      ? {
          select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
          insert: async (row: { attraction_id: string }) => (sources.push(row), { error: null }),
        }
      : {
          insert: (row: { slug: string }) => ({ select: () => ({ single: async () => save(row, false) }) }),
          upsert: (row: { slug: string }, opts: { onConflict: string }) => ({ select: () => ({ single: async () => save(row, opts.onConflict === "slug") }) }),
        },
  } as unknown as SupabaseClient;
}

const record: NormalizedAttraction = {
  integrationId: "osm", externalId: "way/314251669", sourceUrl: "https://www.openstreetmap.org/way/314251669",
  name: "Praça do Desterro", categoryId: "praca", lat: -2.5, lng: -44.3, address: null, city: null, state: null,
  phone: null, website: null, description: null, openingHours: null, fee: null, feeText: null, wikidataId: null, social: {}, raw: {},
};

describe("ingestAttractions", () => {
  it("reaproveita a atração órfã (sem source_record) com o mesmo slug em vez de falhar", async () => {
    const attractions = [{ id: "orfa", slug: "praca-do-desterro-osm-way314251669" }];
    const sources: { attraction_id: string }[] = [];
    await expect(ingestAttractions(fakeDb(attractions, sources), [record])).resolves.toEqual({ created: 1, updated: 0 });
    expect(attractions).toHaveLength(1);
    expect(sources).toEqual([expect.objectContaining({ attraction_id: "orfa", external_id: "way/314251669" })]);
  });
});
