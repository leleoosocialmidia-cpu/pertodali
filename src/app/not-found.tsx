import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-zinc-600 dark:text-zinc-400">O endereço pode ter mudado ou o lugar pode ter sido agrupado com outro registro.</p>
      <Link href="/explorar" className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800">Explorar uma região</Link>
    </main>
  );
}
