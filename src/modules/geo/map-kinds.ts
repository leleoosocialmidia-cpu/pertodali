import { z } from "zod";

// Marca de cada tipo no mapa: cor da marca e forma diferente, para quem não distingue as cores.
export const MARKERS = {
  accommodation: { color: "#b45309", shape: "circle", label: "Onde dormir" },
  attraction: { color: "#047857", shape: "diamond", label: "O que fazer" },
} as const;

export type PlaceKind = keyof typeof MARKERS;

// O que o mapa do Explorar mostra (?mapa=); ausente ou inválido = ambos.
const LAYERS = { hospedagens: "accommodation", atracoes: "attraction" } as const;
export const mapLayer = z.enum(["hospedagens", "atracoes"]).optional().catch(undefined);
export type MapLayer = NonNullable<z.infer<typeof mapLayer>>;

export const showsKind = (layer: MapLayer | undefined, kind: PlaceKind) => !layer || LAYERS[layer] === kind;
