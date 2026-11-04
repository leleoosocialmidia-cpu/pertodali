import Link from "next/link";

export const metadata = { title: "Para estabelecimentos" };

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-4xl leading-tight sm:text-5xl">Para pousadas, hotéis e atrações</h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        O PertoDali está em fase de testes. Durante esse período, <strong>tudo é gratuito</strong> e nada é cobrado.
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Cadastro gratuito</h2>
        <p>
          Cadastre seu estabelecimento com endereço, contato, comodidades e o seu preço. Depois da aprovação, ele aparece nas buscas
          como <strong>informação do próprio estabelecimento</strong>, a fonte de preço mais confiável que exibimos.
        </p>
        <Link href="/anunciar" className="self-start rounded-xl bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800">Cadastrar gratuitamente</Link>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Seu lugar já aparece aqui?</h2>
        <p>
          Muitas hospedagens vêm de fontes abertas, sem foto e com poucas informações. Procure a sua em <Link href="/explorar" className="underline">Explorar</Link>, abra a página dela
          e clique em <strong>Reivindique este cadastro</strong>. Depois que confirmarmos seu vínculo, você envia fotos e completa os dados, sem criar um cadastro duplicado.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Destaque patrocinado</h2>
        <p>
          Seu estabelecimento pode aparecer num bloco <strong>marcado como &quot;Patrocinado&quot;</strong> nas buscas da sua região.
          Esse bloco fica separado dos resultados: o destaque <strong>nunca muda a ordem da lista nem a indicação de menor preço</strong>.
        </p>
        <p className="text-sm text-zinc-500">Na fase de testes, os destaques são concedidos sem custo, por convite. Planos pagos serão anunciados aqui antes de qualquer cobrança.</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Como ganhamos dinheiro (no futuro)</h2>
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
