import Form from "next/form";
import Link from "next/link";
import { btn, btnPrimary, chip } from "@/lib/ui";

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
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-8 pt-16 sm:pt-24 lg:pb-10">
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

          <Form action="/explorar" className="flex max-w-2xl flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white/80 p-3 focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/15 shadow-[0_8px_30px_-12px_rgb(28_26_23/0.18)] backdrop-blur sm:flex-row dark:border-zinc-800 dark:bg-zinc-900/70">
            <label htmlFor="busca" className="sr-only">Cidade, endereço ou coordenadas</label>
            <input id="busca" name="q" required minLength={2} maxLength={200} placeholder="Para onde você vai? Ex.: Ilhabela, SP"
              className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-base placeholder:text-zinc-500 focus:outline-none" />
            <button className={`${btnPrimary} px-6 py-3 sm:text-base`}>Explorar</button>
          </Form>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-zinc-500">Ou comece por um destino</p>
            <ul className="flex flex-wrap gap-2">
              {DESTINOS.map((d) => (
                <li key={d.label}>
                  <Link href={`/explorar?lat=${d.lat}&lng=${d.lng}&r=25&label=${encodeURIComponent(d.label)}`}
                    className={`${chip} min-h-11 px-4 font-medium hover:border-emerald-300 hover:text-emerald-800 hover:shadow-sm dark:hover:border-emerald-700 dark:hover:text-emerald-300`}>
                    {d.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Paisagem />
      </section>

      <section className="bg-emerald-900 text-emerald-50 dark:bg-emerald-950">
        <ul className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-3 md:gap-8">
          {PILARES.map((p, i) => (
            <li key={p.titulo} className="flex flex-col gap-3">
              <span className="font-display text-sm font-semibold text-amber-300">0{i + 1}</span>
              <h2 className="text-2xl text-white">{p.titulo}</h2>
              <p className="leading-relaxed text-emerald-100/85">{p.texto}</p>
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
          <Link href="/anunciar" className={`${btnPrimary} px-5 py-3 sm:text-base`}>Cadastrar grátis</Link>
          <Link href="/para-estabelecimentos" className={`${btn} px-5 py-3 font-semibold sm:text-base`}>Saiba mais</Link>
        </div>
      </section>
    </main>
  );
}

// Ilustração do topo: serra, cachoeira (o que fazer, marcador verde) e pousada (onde dormir, marcador âmbar) dentro de um raio,
// como no mapa. SVG embutido: sem download nem deslocamento de layout, e as cores seguem o tema pelas classes.
// O chão da frente tem a cor da faixa seguinte, então a paisagem "desce" até ela. Elementos principais entre x 400 e 1050,
// a faixa que continua visível no celular com o corte centralizado (slice).
function Paisagem() {
  return (
    <svg role="img" aria-label="Ilustração: serra com cachoeira e uma pousada, com marcadores de mapa e uma trilha tracejada até a pousada"
      viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" className="block h-40 w-full sm:h-56 lg:h-72">
      <circle cx="1010" cy="118" r="52" className="fill-amber-200/70 dark:fill-zinc-200/15" />
      <path d="M1084 70l10 8 10-8M1120 92l8 6 8-6" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="stroke-emerald-800/50 dark:stroke-emerald-200/40" />
      <path d="M0 190C70 160 120 110 190 118S300 70 380 100 520 40 600 70 700 100 760 92 880 50 960 88 1100 70 1190 105 1360 92 1440 120V320H0Z" className="fill-emerald-200 dark:fill-emerald-900" />
      <path d="M468 215C476 160 500 112 538 98L592 94C622 112 642 168 652 215Z" className="fill-emerald-300 dark:fill-emerald-700" />
      <rect x="553" y="96" width="20" height="116" rx="4" className="fill-sky-100 dark:fill-sky-200/60" />
      <path d="M559 104v96M567 112v84" fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-sky-300 dark:stroke-sky-100/70" />
      <path d="M0 250C150 215 280 200 420 215C540 228 600 180 720 190C840 200 900 225 1040 215C1180 205 1300 225 1440 215V320H0Z" className="fill-emerald-400 dark:fill-emerald-800" />
      <ellipse cx="563" cy="208" rx="34" ry="7" className="fill-sky-200 dark:fill-sky-300/40" />
      <ellipse cx="760" cy="200" rx="170" ry="18" fill="none" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" className="stroke-amber-700/70 dark:stroke-amber-300/60" />
      <g className="fill-emerald-600 dark:fill-emerald-600">
        {[[300, 214], [640, 196], [668, 202], [880, 202], [910, 208], [1180, 208]].map(([x, y]) => (
          <g key={x}><rect x={x - 2} y={y} width="4" height="14" /><circle cx={x} cy={y - 4} r="13" /></g>
        ))}
      </g>
      <rect x="730" y="166" width="60" height="32" className="fill-zinc-50 dark:fill-zinc-200" />
      <path d="M720 170L760 138L800 170Z" className="fill-amber-700" />
      <rect x="741" y="176" width="11" height="11" rx="1" className="fill-amber-300" />
      <rect x="767" y="180" width="12" height="18" rx="1" className="fill-emerald-800" />
      <path d="M0 290C200 262 420 258 640 272C860 286 1080 262 1260 266C1340 268 1400 274 1440 278V320H0Z" className="fill-emerald-900 dark:fill-emerald-950" />
      {/* P10. Animação única ao abrir (CSS em globals.css): a trilha se revela da esquerda para a direita
          (a trilha só avança em x, então uma máscara que cresce em scaleX "desenha" o tracejado) e os marcadores caem. */}
      <mask id="trilha-mascara" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="320">
        <rect x="70" y="190" width="700" height="135" fill="#fff" className="trilha-revela" />
      </mask>
      <path d="M80 318C260 292 520 300 660 262S740 212 760 202" fill="none" strokeWidth="3.5" strokeDasharray="2 11" strokeLinecap="round" mask="url(#trilha-mascara)" className="stroke-amber-300" />
      <g className="pino">
        <path d="M563 90C563 90 549 76 549 67a14 14 0 1 1 28 0c0 9-14 23-14 23Z" className="fill-emerald-700 dark:fill-emerald-400" />
        <circle cx="563" cy="67" r="5.5" className="fill-white dark:fill-emerald-950" />
      </g>
      <g className="pino pino-2">
        <path d="M760 134C760 134 742 116 742 104a18 18 0 1 1 36 0c0 12-18 30-18 30Z" className="fill-amber-700" />
        <circle cx="760" cy="104" r="7" className="fill-white" />
      </g>
    </svg>
  );
}
