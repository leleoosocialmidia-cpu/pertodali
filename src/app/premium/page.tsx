import Link from "next/link";
import { Suspense } from "react";
import { actionLink, btnPrimary, card, chip, notice } from "@/lib/ui";
import { formatBRL, formatDateTime } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth/user";
import { FREE, MAX_ITINERARY_DAYS, PRICES } from "@/modules/plans/limits";

export const metadata = { title: "Premium", description: "O que o plano Premium do PertoDali inclui." };

const ROWS: [feature: string, free: string, premium: string][] = [
  ["Busca de hospedagens e atrações, mapa, fotos e preços informados", "Completa", "Completa"],
  ["Favoritos, listas, comparação e avaliações", "Sim", "Sim"],
  ["Roteiro montado por você", `Até ${FREE.itineraryDays} dias`, `Até ${MAX_ITINERARY_DAYS} dias`],
  ["Preenchimento automático do roteiro", "—", "Sim"],
  ["Rota de cada dia no Google Maps e roteiro para imprimir/PDF", "—", "Sim"],
  ["Roteiros salvos na conta", `Até ${FREE.savedItineraries}`, "Sem limite"],
  ["Assistente de viagem com IA", `${FREE.assistantTries} pedidos para experimentar`, "Sem limite (uso justo)"],
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <h1 className="text-4xl">PertoDali Premium</h1>
      <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-400">
        A busca continua grátis para todo mundo. O Premium é para quem planeja viagens com frequência e quer chegar com o roteiro pronto.
      </p>
      <Link href="/assistente" className={`${btnPrimary} mt-4`}>Experimentar o assistente de viagem</Link>
      <Suspense fallback={null}><Status /></Suspense>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Comparação entre o plano grátis e o Premium</caption>
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="col" className="w-1/2 p-3 font-medium text-zinc-500 sm:p-4">Recurso</th>
              <th scope="col" className="p-3 font-semibold sm:p-4">Grátis</th>
              <th scope="col" className="bg-emerald-50 p-3 font-semibold sm:p-4 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">Premium</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([f, free, premium]) => (
              <tr key={f} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                <th scope="row" className="p-3 font-normal sm:p-4">{f}</th>
                <td className="p-3 text-zinc-600 sm:p-4 dark:text-zinc-400">{free}</td>
                <td className="bg-emerald-50/60 p-3 font-medium sm:p-4 dark:bg-emerald-950/40">{premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <p className="text-sm text-zinc-500">Mensal</p>
          <p className="font-display text-3xl font-semibold text-amber-700 dark:text-amber-500">{formatBRL(PRICES.monthly)}<span className="text-base font-normal text-zinc-500">/mês</span></p>
        </div>
        <div className={card}>
          <p className="text-sm text-zinc-500">Anual</p>
          <p className="font-display text-3xl font-semibold text-amber-700 dark:text-amber-500">{formatBRL(PRICES.yearly)}<span className="text-base font-normal text-zinc-500">/ano</span></p>
          <p className={`${chip} mt-2`}>equivale a {formatBRL(PRICES.yearly / 12)}/mês</p>
        </div>
      </div>
      <p role="note" className={`${notice} mt-4 p-4`}>
        Preços previstos. O pagamento online ainda não está disponível: durante a fase de testes, o acesso Premium é liberado pela equipe para testadores convidados. Nada é cobrado.
      </p>
    </main>
  );
}

async function Status() {
  const user = await getCurrentUser();
  if (!user) return <p className="mt-4 text-sm"><Link href="/entrar?next=/premium" className={actionLink}>Entre na sua conta</Link> para ver o seu plano.</p>;
  if (user.role === "admin") return <p className="mt-4 text-sm font-medium text-emerald-800 dark:text-emerald-300">Você é da equipe: todos os recursos estão liberados.</p>;
  return user.premium
    ? <p className="mt-4 text-sm font-medium text-emerald-800 dark:text-emerald-300">Seu Premium está ativo até {formatDateTime(user.premiumUntil!)}.</p>
    : <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">Você está no plano grátis.</p>;
}
