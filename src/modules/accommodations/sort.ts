export const SORTS = ["distancia", "preco", "avaliacao", "custo_beneficio", "relevancia", "recentes"] as const;
export type Sort = (typeof SORTS)[number];

export const SORT_LABELS: Record<Sort, string> = {
  distancia: "Menor distância",
  preco: "Menor preço",
  avaliacao: "Melhor avaliação",
  custo_beneficio: "Melhor custo-benefício",
  relevancia: "Mais relevantes",
  recentes: "Mais recentes",
};

export const VIEWS = ["lista", "cards", "mapa"] as const;

type Sortable = {
  distance_m: number;
  min_price?: number | null;
  rating?: number | null;
  confidence?: number | null;
  discovered_at?: string | null;
};

// Sem o dado necessário, o item vai para o fim (nunca é tratado como zero).
// Patrocínio não entra em nenhuma ordenação; destaques pagos (fase 9) aparecem em bloco separado.
const last = (v: number | null | undefined, dir: 1 | -1) => (v === null || v === undefined ? Infinity : dir * v);

export function sortAccommodations<T extends Sortable>(items: T[], sort: Sort): T[] {
  const key: Record<Sort, (i: T) => number> = {
    distancia: (i) => i.distance_m,
    preco: (i) => last(i.min_price, 1),
    avaliacao: (i) => last(i.rating, -1),
    custo_beneficio: (i) => (i.min_price && i.rating ? -(i.rating / i.min_price) : Infinity),
    // shortcut: relevância = confiança dos dados, depois proximidade; revisitar com sinais de uso.
    relevancia: (i) => -(i.confidence ?? 0) * 1e9 + i.distance_m,
    recentes: (i) => last(i.discovered_at ? Date.parse(i.discovered_at) : null, -1),
  };
  return [...items].sort((a, b) => key[sort](a) - key[sort](b) || a.distance_m - b.distance_m);
}

type SortableAttraction = { distance_m: number; rating?: number | null; has_wiki?: boolean; photo_url?: string | null; discovered_at?: string | null };

// Preço e custo-benefício não se aplicam a atrações: caem na distância.
export function sortAttractions<T extends SortableAttraction>(items: T[], sort: Sort): T[] {
  const key = (i: T) => {
    if (sort === "avaliacao") return last(i.rating, -1);
    if (sort === "relevancia") return -((i.has_wiki ? 2 : 0) + (i.photo_url ? 1 : 0));
    if (sort === "recentes") return last(i.discovered_at ? Date.parse(i.discovered_at) : null, -1);
    return i.distance_m;
  };
  return [...items].sort((a, b) => key(a) - key(b) || a.distance_m - b.distance_m);
}
