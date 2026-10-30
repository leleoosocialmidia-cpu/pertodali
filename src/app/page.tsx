export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-16">
      <section className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Onde ficar e o que visitar, <span className="text-emerald-700 dark:text-emerald-400">perto dali</span>.
        </h1>
        <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
          Hospedagens, pousadas, campings e atrações turísticas do Brasil reunidas num só lugar,
          sempre com a fonte e a data de cada informação.
        </p>
      </section>

      <section aria-labelledby="em-breve" className="rounded-lg border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
        <h2 id="em-breve" className="font-semibold">Em construção</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          A busca por cidade, endereço ou ponto no mapa chega na próxima etapa. Por enquanto você já pode criar sua conta.
        </p>
      </section>
    </main>
  );
}
