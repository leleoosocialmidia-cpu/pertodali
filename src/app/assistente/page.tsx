import { Assistant } from "./Assistant";

export const metadata = { title: "Assistente de viagem" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold">Assistente de viagem</h1>
      <p className="mt-2 mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Conte o que você procura. As sugestões vêm só das hospedagens e atrações que existem na nossa base, com suas fontes.
      </p>
      <Assistant />
    </main>
  );
}
