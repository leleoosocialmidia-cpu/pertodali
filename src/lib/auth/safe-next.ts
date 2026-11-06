// Evita open redirect: só caminhos internos ("/x"), nunca "//host". Barra invertida e caracteres de controle
// são recusados em qualquer posição porque o navegador os normaliza (ex.: "/\host" e "/<tab>/host" viram "//host").
export function safeNext(next: unknown, fallback = "/conta"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || /[\x00-\x1f\\]/.test(next)) {
    return fallback;
  }
  return next;
}
