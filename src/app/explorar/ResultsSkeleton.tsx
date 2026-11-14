// P2. Esqueleto do Explorar com as mesmas caixas e alturas do Explorer (busca, filtros, visão e linhas da lista),
// para a troca pelo conteúdo real não empurrar nada. Vai no "shell" estático e aparece no primeiro byte.
const bloco = "rounded-xl bg-zinc-100 dark:bg-zinc-900";

export function ResultsSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="sr-only" role="status">Carregando…</p>
      <div aria-hidden="true" className="contents">
        {/* Cartão da busca: rótulo (20 px), campo + botão (40/44 px) e linha do raio (40/44 px). */}
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white/80 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className={`${bloco} h-5 w-64 max-w-full`} />
          <div className={`${bloco} h-10 max-w-2xl max-sm:h-11`} />
          <div className={`${bloco} h-10 w-48 max-sm:h-11`} />
        </div>
        {/* Filtros (fechados) e seletor de visão. */}
        <div className={`${bloco} h-[46px] rounded-2xl`} />
        <div className={`${bloco} h-12 w-full sm:w-64 max-sm:h-[52px]`} />
        {/* "Mostrar no mapa" (Ambos/Hospedagens/Atrações): só aparece em tela larga na visão lista. */}
        <div className={`${bloco} hidden h-[52px] w-80 lg:block`} />
        <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <div className={`${bloco} h-5 w-3/4`} />
            <div className={`${bloco} mt-6 h-8 w-48`} />
            <ul className="mt-3 flex flex-col">
              {Array.from({ length: 6 }, (_, i) => (
                // Mesma caixa do item da lista (px-2 py-3, miniatura de 64 px, ~78 px de texto).
                <li key={i} className="flex gap-4 px-2 py-3">
                  <div className={`${bloco} h-16 w-16 shrink-0`} />
                  <div className="flex h-[78px] flex-1 flex-col gap-2">
                    <div className={`${bloco} h-5 w-2/3`} />
                    <div className={`${bloco} h-4 w-1/2`} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className={`${bloco} hidden rounded-2xl lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-7rem)]`} />
        </div>
      </div>
    </div>
  );
}
