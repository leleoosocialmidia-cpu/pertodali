// Ilustração do tipo de lugar quando ainda não há foto com licença livre (não finge ser foto do lugar).
const NATURE = ["cachoeira", "praia", "trilha", "parque_natural", "pico", "caverna", "rio_lago", "natureza", "mirante", "parque", "rural"];
const CULTURE = ["museu", "arte", "historico", "monumento", "religioso", "cultural"];

type Icon = "montanha" | "cultura" | "lazer" | "cama";
const iconFor = (kind: "hospedagem" | "atracao", category?: string | null): Icon =>
  kind === "hospedagem" ? "cama" : NATURE.includes(category ?? "") ? "montanha" : CULTURE.includes(category ?? "") ? "cultura" : "lazer";

const PATHS: Record<Icon, string> = {
  montanha: "M3 20h18L14.5 8l-3.5 6-2.5-3.5L3 20Zm13-13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  cultura: "M3 9 12 4l9 5M5 10v8m4.67-8v8m4.66-8v8M19 10v8M3 20h18",
  lazer: "m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z",
  cama: "M3 18v-7a2 2 0 0 1 2-2h6v5h10v4M3 14h18M21 18v2M3 18v2m4-8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
};

export function NoPhoto({ kind, category, label, size = "card" }: { kind: "hospedagem" | "atracao"; category?: string | null; label?: string; size?: "card" | "large" }) {
  const icon = iconFor(kind, category);
  return (
    <div className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl bg-[linear-gradient(135deg,var(--color-emerald-50),var(--color-amber-50))] text-emerald-800/70 dark:bg-[linear-gradient(135deg,var(--color-emerald-950),var(--color-zinc-900))] dark:text-emerald-300/70 ${size === "large" ? "aspect-[16/7] rounded-2xl" : "aspect-[4/3]"}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={size === "large" ? "h-14 w-14" : "h-10 w-10"} fill={icon === "cultura" || icon === "cama" ? "none" : "currentColor"} stroke={icon === "cultura" || icon === "cama" ? "currentColor" : "none"} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[icon]} />
      </svg>
      {label && <span className="text-sm font-medium">{label}</span>}
      <span className="text-xs text-zinc-500 dark:text-zinc-400">Sem foto livre ainda</span>
    </div>
  );
}
