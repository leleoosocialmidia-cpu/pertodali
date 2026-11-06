// Etiquetas do OpenStreetMap (gravadas em `details` pelo banco) em rótulos e valores em português.
const YES_NO: Record<string, string> = { yes: "Sim", no: "Não" };

const FIELDS: [key: string, label: string, values?: Record<string, string>, format?: (v: string) => string][] = [
  ["stars", "Estrelas", undefined, (v) => `${v} ★`],
  ["rooms", "Quartos"],
  ["beds", "Camas"],
  ["capacity", "Capacidade"],
  ["check_in", "Check-in"],
  ["check_out", "Check-out"],
  ["internet_access", "Internet", { wlan: "Wi-Fi", wifi: "Wi-Fi", yes: "Sim", no: "Não", wired: "Por cabo", terminal: "Computador disponível" }],
  ["internet_access:fee", "Custo da internet", { no: "Gratuita", yes: "Paga", customers: "Gratuita para hóspedes/clientes" }],
  ["air_conditioning", "Ar-condicionado", YES_NO],
  ["swimming_pool", "Piscina", YES_NO],
  ["wheelchair", "Acessível a cadeirantes", { yes: "Sim", limited: "Parcialmente", no: "Não" }],
  ["dog", "Animais", { yes: "Aceita cães", no: "Não aceita cães", leashed: "Cães na coleira", outside: "Cães só na área externa" }],
  ["smoking", "Fumar", { no: "Proibido", yes: "Permitido", outside: "Só na área externa", separated: "Em área separada", isolated: "Em área isolada" }],
  ["reservation", "Reserva", { required: "Obrigatória", recommended: "Recomendada", yes: "Aceita", no: "Não aceita", only: "Só com reserva" }],
  ["access", "Acesso", { yes: "Aberto ao público", permissive: "Permitido pelo proprietário", customers: "Só clientes", private: "Privado", no: "Proibido" }],
  ["toilets", "Banheiros", YES_NO],
  ["drinking_water", "Água potável", YES_NO],
  ["shower", "Chuveiro", YES_NO],
  ["ele", "Altitude", undefined, (v) => `${Number(v).toLocaleString("pt-BR")} m`],
  ["heritage", "Patrimônio tombado", undefined, () => "Sim"],
  ["operator", "Administração"],
];

export type DetailRow = { label: string; value: string; email?: boolean };

export function placeDetails(details: Record<string, string> | null | undefined): DetailRow[] {
  const d = details ?? {};
  const rows: DetailRow[] = [];
  const email = d.email ?? d["contact:email"];
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) rows.push({ label: "E-mail", value: email, email: true });
  for (const [key, label, values, format] of FIELDS) {
    const raw = d[key]?.trim();
    if (!raw) continue;
    if (key === "ele" && !Number.isFinite(Number(raw))) continue;
    rows.push({ label, value: values?.[raw] ?? (format ? format(raw) : raw) });
  }
  return rows;
}

// Etiquetas do OSM que o responsável mantém (ou não consegue corrigir) e que poderiam contradizê-lo.
export const OWNER_MANAGED_KEYS = ["rooms", "beds", "capacity", "internet_access", "internet_access:fee", "air_conditioning", "swimming_pool", "email", "contact:email"];

export function withoutOwnerManaged(details: Record<string, string> | null | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(details ?? {}).filter(([k]) => !OWNER_MANAGED_KEYS.includes(k)));
}
