// P6. Dois ícones empilhados na mesma célula: ao concluir, o ícone da ação dá lugar a um check (150 ms, só opacity e scale).
const ICONS = {
  copiar: <><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5v-.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" /></>,
  compartilhar: <><path d="M8 10V2M5 4.5 8 1.5l3 3" /><path d="M5.5 7H4.5A1.5 1.5 0 0 0 3 8.5v4A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5v-4A1.5 1.5 0 0 0 11.5 7h-1" /></>,
};

const svg = "h-4 w-4 transition duration-150 [grid-area:1/1]";

export function SwapIcon({ icon, done }: { icon: keyof typeof ICONS; done: boolean }) {
  return (
    <span aria-hidden="true" className="grid">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
        className={`${svg} ${done ? "scale-75 opacity-0" : "scale-100 opacity-100"}`}>
        {ICONS[icon]}
      </svg>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className={`${svg} text-emerald-700 dark:text-emerald-400 ${done ? "scale-100 opacity-100" : "scale-75 opacity-0"}`}>
        <path d="m3 8.5 3.2 3L13 4.5" />
      </svg>
    </span>
  );
}
