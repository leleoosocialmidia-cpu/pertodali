// Monta o link de afiliado a partir do modelo cadastrado pelo admin. Só aceita https.
export function affiliateUrl(template: string, place: { name: string; city?: string | null }): string | null {
  const values: Record<string, string> = {
    busca: [place.name, place.city].filter(Boolean).join(" "),
    nome: place.name,
    cidade: place.city ?? "",
  };
  const url = template.replace(/\{(busca|nome|cidade)\}/g, (_, k: string) => encodeURIComponent(values[k]));
  return isHttpsUrl(url) ? url : null;
}

export function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// Robôs e pré-carregamentos não contam como clique.
export const isBot = (userAgent: string | null) => !userAgent || /bot|crawl|spider|slurp|preview|prefetch|headless/i.test(userAgent);
