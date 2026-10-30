// Evita open redirect: só caminhos internos ("/x"), nunca "//host" ou "/\host".
export function safeNext(next: unknown, fallback = "/conta"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
