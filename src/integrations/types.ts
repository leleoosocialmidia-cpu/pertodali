// Contrato comum das fontes. Cada fonte vive em src/integrations/<id>/ e devolve registros normalizados.

export type BBox = { south: number; west: number; north: number; east: number };

export type NormalizedAccommodation = {
  integrationId: string;
  externalId: string;           // id estável na fonte, ex.: 'node/123'
  sourceUrl: string;
  name: string;
  typeId: string;               // id de accommodation_types
  lat: number;
  lng: number;
  address: string | null;
  city: string | null;
  state: string | null;         // UF de 2 letras
  phone: string | null;
  website: string | null;
  description: string | null;
  social: Record<string, string>;
  amenities: string[];          // ids de amenities
  raw: unknown;
};

export interface AccommodationSource {
  id: string;
  enabled(): boolean;
  fetchAccommodations(bbox: BBox): Promise<NormalizedAccommodation[]>;
}
