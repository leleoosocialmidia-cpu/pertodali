import Link from "next/link";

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

      <div>
        <Link href="/explorar" className="inline-block rounded-md bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800">
          Explorar uma região
        </Link>{" "}
        <Link href="/assistente" className="ml-2 inline-block rounded-md border border-zinc-300 px-5 py-3 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Pedir ao assistente
        </Link>
        <p className="mt-3 text-sm text-zinc-500">Versão de testes: a base de hospedagens e atrações ainda está sendo construída.</p>
        <p className="mt-6 text-sm">
          Tem uma pousada, hotel ou casa de temporada?{" "}
          <Link href="/anunciar" className="text-emerald-700 underline dark:text-emerald-400">Cadastre gratuitamente</Link>{" "}
          ou <Link href="/para-estabelecimentos" className="underline">saiba mais</Link>.
        </p>
      </div>
    </main>
  );
}
