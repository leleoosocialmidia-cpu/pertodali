// Classes de estilo compartilhadas. Fora de arquivos "use client": páginas do servidor também usam como texto.
// max-sm: 44 px de toque e campos com 16 px no celular (evita o zoom do Safari no iPhone).
// Atenção: sem tailwind-merge, uma classe extra só sobrescreve se vier depois no CSS (ex.: px-2 não vence px-4; text-base não vence text-sm).
export const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium shadow-sm hover:border-zinc-400 hover:shadow disabled:pointer-events-none disabled:opacity-60 max-sm:min-h-11 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600";
export const btnPrimary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-800 hover:shadow-md disabled:pointer-events-none disabled:opacity-60 max-sm:min-h-11";
export const card = "rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
export const field = "min-h-10 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm placeholder:text-zinc-500 hover:border-zinc-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 max-sm:min-h-11 max-sm:text-base dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600";
// Aviso em âmbar (limite de plano, dado em análise, falha de fonte).
export const notice = "rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200";
// Selo arredondado (categoria, fonte, data, filtro). Cores não se sobrescrevem por concatenação
// (o Tailwind ordena cores por nome e zinc/white vencem): para outra cor, use chipBase + as cores.
export const chipBase = "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-sm";
export const chip = `${chipBase} border-zinc-200 bg-white/70 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300`;
export const chipOn = `${chipBase} border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600`;
// Balão aberto com o atributo HTML popover (sem JS): centrado na tela; "balao" dá a entrada de 150 ms (globals.css).
export const popoverBox = "balao m-auto w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-zinc-200 bg-white p-3 text-sm leading-relaxed text-zinc-700 shadow-lg backdrop:bg-zinc-950/10 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300";
export const actionLink ="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300";
