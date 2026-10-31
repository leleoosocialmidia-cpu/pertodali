import Form from "next/form";
import Link from "next/link";

// Destinos de partida com coordenadas reais do centro de cada cidade.
const DESTINOS = [
  { label: "Campos do Jordão, SP", lat: -22.739, lng: -45.591 },
  { label: "Paraty, RJ", lat: -23.219, lng: -44.717 },
  { label: "Alto Paraíso de Goiás, GO", lat: -14.132, lng: -47.51 },
  { label: "Bonito, MS", lat: -21.121, lng: -56.482 },
  { label: "Gramado, RS", lat: -29.378, lng: -50.876 },
];

const PILARES = [
  { titulo: "Tudo num raio", texto: "Escolha um ponto e uma distância: pousadas, campings, cachoeiras, trilhas e mirantes ao redor, no mapa ou em lista." },
  { titulo: "Fonte e data em cada dado", texto: "Cada preço, foto e informação mostra de onde veio e quando foi consultado. Estimativa nunca aparece como preço confirmado." },
  { titulo: "Roteiro e assistente", texto: "Monte um roteiro dia a dia com os horários de visita ou descreva a viagem e receba sugestões só de lugares que existem." },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="relative overflow-hidden">
        {/* Relevo suave em verde-mata e terracota, sem imagem de banco. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_85%_10%,color-mix(in_oklab,var(--color-emerald-200)_45%,transparent),transparent),radial-gradient(45%_40%_at_5%_90%,color-mix(in_oklab,var(--color-amber-200)_35%,transparent),transparent)] dark:opacity-25" />
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-16 pt-16 sm:pt-24 lg:pb-24">
          <div className="max-w-3xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-600 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" /> Versão de testes · gratuito
            </p>
            <h1 className="text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              Onde ficar e o que visitar, <em className="font-medium text-emerald-700 dark:text-emerald-400">perto dali</em>.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
              Hospedagens e atrações do Brasil reunidas num só mapa, sempre com a fonte e a data de cada informação.
            </p>
          </div>

          <Form action="/explorar" className="flex max-w-2xl flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white/80 p-3 shadow-[0_8px_30px_-12px_rgb(28_26_23/0.18)] backdrop-blur sm:flex-row dark:border-zinc-800 dark:bg-zinc-900/70">
            <label htmlFor="busca" className="sr-only">Cidade, endereço ou coordenadas</label>
            <input id="busca" name="q" required minLength={2} maxLength={200} placeholder="Para onde você vai? Ex.: Ilhabela, SP"
              className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-base placeholder:text-zinc-500 focus:outline-none" />
            <button className="rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white shadow-sm hover:bg-emerald-800 hover:shadow-md">Explorar</button>
          </Form>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-zinc-500">Ou comece por um destino</p>
            <ul className="flex flex-wrap gap-2">
              {DESTINOS.map((d) => (
                <li key={d.label}>
                  <Link href={`/explorar?lat=${d.lat}&lng=${d.lng}&r=25&label=${encodeURIComponent(d.label)}`}
                    className="inline-flex rounded-full border border-zinc-200 bg-white/70 px-4 py-2 text-sm font-medium text-zinc-700 hover:-translate-y-0.5 hover:border-emerald-300 hover:text-emerald-800 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300">
                    {d.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-y border-zinc-200/70 bg-white/60 dark:border-zinc-800/70 dark:bg-zinc-900/40">
        <ul className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-3 md:gap-8">
          {PILARES.map((p, i) => (
            <li key={p.titulo} className="flex flex-col gap-3">
              <span className="font-display text-sm font-semibold text-amber-700 dark:text-amber-400">0{i + 1}</span>
              <h2 className="text-2xl">{p.titulo}</h2>
              <p className="leading-relaxed text-zinc-600 dark:text-zinc-400">{p.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h2 className="text-3xl">Tem uma pousada, chalé ou camping?</h2>
          <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">
            Cadastre de graça com suas fotos e seu preço. Depois da aprovação, ele aparece nas buscas como informação do próprio estabelecimento.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/anunciar" className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white shadow-sm hover:bg-emerald-800 hover:shadow-md">Cadastrar grátis</Link>
          <Link href="/para-estabelecimentos" className="rounded-xl border border-zinc-300 px-5 py-3 font-semibold hover:border-zinc-400 hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900">Saiba mais</Link>
        </div>
      </section>
    </main>
  );
}
