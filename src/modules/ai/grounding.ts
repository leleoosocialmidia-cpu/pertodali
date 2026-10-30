// A IA só pode recomendar o que veio do banco: ids desconhecidos são descartados e
// um motivo que cita preço inexistente nos dados perde o texto (o item continua, com dados reais).

const PRICE = /R\$\s?([\d.]+(?:,\d{1,2})?)/g;
const toNumber = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

export function groundPicks<T extends { id: string; min_price?: number | null }>(
  picks: { id: string; motivo?: string | null }[],
  candidates: T[],
): { id: string; motivo: string | null }[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const seen = new Set<string>();
  return picks.flatMap((p) => {
    const c = byId.get(p.id);
    if (!c || seen.has(p.id)) return [];
    seen.add(p.id);
    const motivo = p.motivo?.trim().slice(0, 300) || null;
    const prices = motivo ? [...motivo.matchAll(PRICE)].map((m) => toNumber(m[1])) : [];
    const invented = prices.some((v) => c.min_price == null || Math.abs(v - c.min_price) > 0.5);
    return [{ id: p.id, motivo: invented ? null : motivo }];
  });
}
