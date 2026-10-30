import { z } from "zod";

export type Catalog = { types: string[]; amenities: string[]; categories: string[] };

// Esquema enviado à IA: só valores conhecidos do catálogo, para a resposta virar filtro sem tradução.
export function intentJsonSchema(c: Catalog) {
  const list = (values: string[]) => ({ type: "array", items: { type: "string", enum: values } });
  const nullable = (type: string) => ({ type: [type, "null"] });
  return {
    type: "object",
    properties: {
      destino: { ...nullable("string"), description: "Cidade, região ou endereço citado; null se não houver" },
      raio_km: { ...nullable("number"), description: "Distância máxima citada em km; null se não citada" },
      noites: { ...nullable("integer"), description: "Número de noites (3 dias costuma ser 2 noites, salvo se dito)" },
      data_entrada: { ...nullable("string"), description: "AAAA-MM-DD, só se a data foi dita" },
      hospedes: nullable("integer"),
      orcamento_total_brl: { ...nullable("number"), description: "Orçamento total da viagem em reais, se citado" },
      orcamento_diaria_brl: { ...nullable("number"), description: "Valor máximo por diária, se citado" },
      tipos_hospedagem: list(c.types),
      comodidades: list(c.amenities),
      categorias_atracao: list(c.categories),
      preferencias: { type: "array", items: { type: "string" }, description: "Outras preferências curtas, ex.: tranquilo, romântico" },
    },
    required: ["destino", "noites", "tipos_hospedagem", "comodidades", "categorias_atracao", "preferencias"],
  };
}

export const INTENT_SYSTEM = (today: string) => `Você converte pedidos de viagem em português em filtros de busca.
Regras: extraia apenas o que o usuário disse ou que decorre diretamente do pedido; não invente destino, datas, valores ou preferências.
Use somente os valores das listas permitidas. "Atrações naturais" inclui cachoeira, praia, rio_lago, parque_natural, trilha, mirante, pico, caverna.
Hoje é ${today}. Datas relativas ("próximo sábado") podem ser convertidas a partir de hoje.`;

const nullableNumber = (min: number, max: number) => z.number().min(min).max(max).nullable().catch(null);

// Valida a resposta da IA: valores fora do catálogo ou dos limites são descartados, nunca usados.
export function parseIntent(raw: unknown, c: Catalog) {
  const inList = (values: string[]) => z.array(z.string()).catch([]).transform((a) => [...new Set(a.filter((v) => values.includes(v)))]);
  return z
    .object({
      destino: z.string().trim().min(2).max(120).nullable().catch(null),
      raio_km: nullableNumber(1, 200).optional().transform((v) => v ?? null),
      noites: z.number().int().min(1).max(30).nullable().catch(null),
      data_entrada: z.iso.date().nullable().optional().catch(null).transform((v) => v ?? null),
      hospedes: z.number().int().min(1).max(30).nullable().optional().catch(null).transform((v) => v ?? null),
      orcamento_total_brl: nullableNumber(1, 1_000_000).optional().transform((v) => v ?? null),
      orcamento_diaria_brl: nullableNumber(1, 100_000).optional().transform((v) => v ?? null),
      tipos_hospedagem: inList(c.types),
      comodidades: inList(c.amenities),
      categorias_atracao: inList(c.categories),
      preferencias: z.array(z.string().max(40)).max(8).catch([]),
    })
    .parse(raw ?? {});
}

export type Intent = ReturnType<typeof parseIntent>;

// Teto por diária: o informado, ou o orçamento total dividido pelas noites (premissa exibida ao usuário).
export function nightlyCap(i: Intent): { value: number; assumption: string | null } | null {
  if (i.orcamento_diaria_brl) return { value: i.orcamento_diaria_brl, assumption: null };
  if (i.orcamento_total_brl && i.noites) {
    return { value: Math.floor(i.orcamento_total_brl / i.noites), assumption: "orçamento total dividido pelas noites, sem descontar passeios e alimentação" };
  }
  return null;
}
