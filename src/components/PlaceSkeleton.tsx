// Esqueleto estático das páginas de lugar (hospedagem e atração). Ocupa ao menos a altura da tela,
// para o rodapé não aparecer e depois ser empurrado quando os dados chegam (evita salto de layout).
const bloco = "rounded-xl bg-zinc-100 dark:bg-zinc-900";

export function PlaceSkeleton() {
  return (
    <div className="min-h-[100svh]">
      <p className="sr-only" role="status">Carregando…</p>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <div className={`${bloco} h-4 w-40`} />
        <div className={`${bloco} h-9 w-3/4 max-w-xl`} />
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="flex flex-col gap-4">
            <div className={`${bloco} aspect-[16/9] w-full`} />
            <div className={`${bloco} h-4 w-full`} />
            <div className={`${bloco} h-4 w-11/12`} />
            <div className={`${bloco} h-4 w-2/3`} />
          </div>
          <div className={`${bloco} h-64`} />
        </div>
      </div>
    </div>
  );
}
