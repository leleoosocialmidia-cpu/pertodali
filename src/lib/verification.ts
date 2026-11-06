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

export const STALE_PRICE_DAYS = 30;

// Dia do calendário em Brasília, para "hoje" bater com o que o visitante vê.
const dayOf = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));

// "Conferido" e nunca "confirmado": é a data da consulta, não garantia do preço.
export function priceFreshness(lastCheckedAt: string | null, now: Date) {
  if (!lastCheckedAt) return { label: "data da consulta desconhecida", stale: true };
  const days = Math.round((dayOf(now) - dayOf(new Date(lastCheckedAt))) / 864e5);
  const label = days <= 0 ? "conferido hoje" : `conferido há ${days} ${days === 1 ? "dia" : "dias"}`;
  return { label, stale: days > STALE_PRICE_DAYS };
}

// Preço vencido não pode exibir "Confirmado…": a confirmação era da consulta antiga.
export function offerStatusLabel(status: string, stale: boolean) {
  return stale && ["confirmado_fonte", "site_oficial", "publicacao"].includes(status) ? "A confirmar (consulta antiga)" : VERIFICATION_LABELS[status];
}
