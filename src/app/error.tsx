"use client";

import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Algo deu errado</h1>
      <p className="text-zinc-600 dark:text-zinc-400">Não foi possível carregar esta página. Tente de novo em instantes.</p>
      <button onClick={() => retry()} className="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800">Tentar de novo</button>
    </main>
  );
}
