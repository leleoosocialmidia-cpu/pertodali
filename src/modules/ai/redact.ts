// LGPD: o texto vai para um provedor externo de IA, então removemos dados pessoais óbvios antes do envio.
const PATTERNS: RegExp[] = [
  /[\w.+-]+@[\w-]+\.[\w.]+/g,                              // e-mail
  /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,                     // CPF
  /(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g,      // telefone
];

export function redactPersonalData(text: string): string {
  return PATTERNS.reduce((t, re) => t.replace(re, "[removido]"), text);
}
