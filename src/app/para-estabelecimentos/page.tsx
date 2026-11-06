import Link from "next/link";
import { btn, btnPrimary, card } from "@/lib/ui";

export const metadata = { title: "Para estabelecimentos" };

// Três caminhos lado a lado (cadastrar, reivindicar, destacar), cada um com a sua ação no fim do cartão.
const num = "font-display text-sm font-semibold text-amber-700 dark:text-amber-400";

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-10 sm:px-6">
      <header className="flex max-w-3xl flex-col gap-4">
        <h1 className="text-4xl leading-tight sm:text-5xl">Para pousadas, hotéis e atrações</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          O PertoDali está em fase de testes. Durante esse período, <strong>tudo é gratuito</strong> e nada é cobrado.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <section className={`${card} flex flex-col gap-3`}>
          <span className={num}>01</span>
          <h2 className="text-2xl">Cadastro gratuito</h2>
          <p className="flex-1 leading-relaxed">
            Cadastre seu estabelecimento com endereço, contato, comodidades e o seu preço. Depois da aprovação, ele aparece nas buscas
            como <strong>informação do próprio estabelecimento</strong>, a fonte de preço mais confiável que exibimos.
          </p>
          <Link href="/anunciar" className={`${btnPrimary} self-start`}>Cadastrar gratuitamente</Link>
        </section>

        <section className={`${card} flex flex-col gap-3`}>
          <span className={num}>02</span>
          <h2 className="text-2xl">Seu lugar já aparece aqui?</h2>
          <p className="flex-1 leading-relaxed">
            Muitas hospedagens vêm de fontes abertas, sem foto e com poucas informações. Procure a sua em Explorar, abra a página dela
            e clique em <strong>Reivindique este cadastro</strong>. Depois que confirmarmos seu vínculo, você envia fotos e completa os dados, sem criar um cadastro duplicado.
          </p>
          <Link href="/explorar" className={`${btn} self-start font-semibold`}>Procurar meu lugar</Link>
        </section>

        <section className={`${card} flex flex-col gap-3`}>
          <span className={num}>03</span>
          <h2 className="text-2xl">Destaque patrocinado</h2>
          <p className="leading-relaxed">
            Seu estabelecimento pode aparecer num bloco <strong>marcado como &quot;Patrocinado&quot;</strong> nas buscas da sua região.
            Esse bloco fica separado dos resultados: o destaque <strong>nunca muda a ordem da lista nem a indicação de menor preço</strong>.
          </p>
          <p className="text-sm text-zinc-500">Na fase de testes, os destaques são concedidos sem custo, por convite. Planos pagos serão anunciados aqui antes de qualquer cobrança.</p>
        </section>
      </div>

      <section className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-2xl">Como ganhamos dinheiro (no futuro)</h2>
        <ul className="list-disc pl-6">
          <li>Links de parceiros de reserva, identificados na página, que podem nos pagar comissão.</li>
          <li>Destaques patrocinados, sempre marcados.</li>
          <li>Planos para estabelecimentos.</li>
        </ul>
        <p className="text-sm text-zinc-500">Não vendemos dados pessoais. Veja a <Link href="/privacidade" className="underline">política de privacidade</Link>.</p>
      </section>
    </main>
  );
}
