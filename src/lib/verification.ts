export const VERIFICATION_LABELS: Record<string, string> = {
  confirmado_fonte: "Confirmado pela fonte",
  site_oficial: "Encontrado em site oficial",
  publicacao: "Encontrado em publicação",
  nao_verificado: "Informação não verificada",
  desatualizado: "Informação desatualizada",
  indisponivel: "Indisponível",
  fonte_inacessivel: "Fonte inacessível",
};

export function confidenceLabel(confidence: number) {
  if (confidence >= 0.8) return "Alta";
  if (confidence >= 0.5) return "Média";
  return "Baixa";
}
