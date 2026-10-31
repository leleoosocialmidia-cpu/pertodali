// Correspondência estrita entre o nome do lugar e um item da Wikidata ou um arquivo do Commons.
// Na dúvida, não associa: foto errada é pior que nenhuma foto.

// Palavras que não identificam o lugar (tipo de estabelecimento, artigos, preposições).
const GENERIC = new Set([
  "pousada", "hotel", "hostel", "albergue", "chale", "chales", "camping", "resort", "flat", "apart", "suites", "suite",
  "inn", "lodge", "casa", "temporada", "guest", "house", "spa", "de", "da", "do", "das", "dos", "e", "a", "o", "the",
  "jpg", "jpeg", "png", "webp", "tif", "tiff", "img", "dsc", "panoramio", "file", "arquivo", "foto", "photo",
]);

export function nameTokens(text: string): Set<string> {
  return new Set(
    text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
      .replace(/^file:/, "").split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && !GENERIC.has(t) && !/^\d+$/.test(t)),
  );
}

const subset = (a: Set<string>, b: Set<string>) => [...a].every((t) => b.has(t));

// Rótulo da Wikidata: mesmo conjunto de palavras, ou um contém o outro com pelo menos 2 palavras significativas.
export function labelMatches(place: string, label: string): boolean {
  const p = nameTokens(place), l = nameTokens(label);
  if (!p.size || !l.size) return false;
  if (p.size === l.size && subset(p, l)) return true;
  return Math.min(p.size, l.size) >= 2 && (subset(p, l) || subset(l, p));
}

// Título de arquivo do Commons: todas as palavras do lugar aparecem no título
// (com 2+ palavras, ou uma palavra longa e rara o bastante).
export function fileMatches(place: string, fileTitle: string): boolean {
  const p = nameTokens(place), f = nameTokens(fileTitle);
  if (!p.size || !subset(p, f)) return false;
  return p.size >= 2 || [...p][0].length >= 6;
}
