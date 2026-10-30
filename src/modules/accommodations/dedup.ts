// Pontuação de "mesmo estabelecimento" entre um registro novo e um existente próximo.

export const AUTO_MERGE = 0.9;   // ≥: anexa a nova fonte à hospedagem existente
export const REVIEW = 0.6;       // entre REVIEW e AUTO_MERGE: cria separado e envia para revisão

export type MatchInput = {
  nameSimilarity: number;        // trigram 0..1 calculado no banco (sem acento, minúsculo)
  distanceM: number;
  phoneA: string | null;
  phoneB: string | null;
  websiteA: string | null;
  websiteB: string | null;
};

export const phoneKey = (p: string | null) => {
  const digits = p?.replace(/\D/g, "") ?? "";
  return digits.length >= 8 ? digits.slice(-8) : null; // ignora DDI/DDD/formatação
};

export const domainKey = (url: string | null) => {
  if (!url) return null;
  try {
    return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
};

function distanceScore(m: number) {
  if (m <= 30) return 1;
  if (m <= 100) return 0.8;
  if (m <= 200) return 0.5;
  return 0.2;
}

// Média ponderada só dos sinais presentes nos dois lados; telefone ou site diferentes pesam contra.
export function matchScore(i: MatchInput): { score: number; reasons: Record<string, number> } {
  const reasons: Record<string, number> = { nome: i.nameSimilarity, distancia: distanceScore(i.distanceM) };
  const weights: Record<string, number> = { nome: 0.55, distancia: 0.2 };

  const [pa, pb] = [phoneKey(i.phoneA), phoneKey(i.phoneB)];
  if (pa && pb) {
    reasons.telefone = pa === pb ? 1 : 0;
    weights.telefone = 0.2;
  }
  const [da, db] = [domainKey(i.websiteA), domainKey(i.websiteB)];
  if (da && db) {
    reasons.site = da === db ? 1 : 0;
    weights.site = 0.2;
  }

  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  const score = Object.keys(weights).reduce((acc, k) => acc + reasons[k] * weights[k], 0) / total;
  return { score: Math.round(score * 100) / 100, reasons };
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
