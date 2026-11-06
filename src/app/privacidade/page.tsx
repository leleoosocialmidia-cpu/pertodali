export const metadata = { title: "Privacidade" };

// shortcut: rascunho técnico, não revisado juridicamente; substituir por texto revisado antes do lançamento público.
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 [&_h2]:mt-6 [&_h2]:font-semibold [&_p]:mt-2">
      <h1 className="text-2xl font-semibold">Política de Privacidade (rascunho)</h1>
      <p className="text-sm text-amber-700 dark:text-amber-400">Versão de testes — texto ainda não revisado juridicamente.</p>
      <h2>Dados coletados</h2>
      <p>Nome, e-mail e senha (armazenada apenas como hash pelo provedor de autenticação), preferências, favoritos, listas, roteiros, comparações, alertas, avaliações e as últimas 100 pesquisas feitas com a conta. Quem reivindica um estabelecimento informa também um telefone e como confirmar o vínculo; esses dois dados são apagados assim que o pedido é decidido ou, se não for analisado em 60 dias, quando ele expira.</p>
      <h2>Finalidade</h2>
      <p>Permitir login e personalizar a plataforma. Não vendemos dados pessoais.</p>
      <h2>Links de parceiros e patrocínio</h2>
      <p>Alguns links levam a parceiros que podem pagar comissão ao PertoDali, sem custo extra para você; eles são identificados na página. Destaques patrocinados aparecem num bloco marcado e não mudam a ordem dos resultados. Contamos os cliques nesses links apenas com o tipo do link, o destino e a hora, sem guardar quem clicou, IP ou navegador.</p>
      <h2>Inteligência artificial</h2>
      <p>O texto dos pedidos ao assistente é enviado ao Google Gemini para ser interpretado. Antes do envio removemos automaticamente e-mails, telefones e CPFs; pedimos que você não inclua outros dados pessoais. No plano gratuito do Gemini, o Google pode usar esse texto para melhorar seus modelos. Guardamos só a data de cada pedido (não o texto), para contar os pedidos grátis do plano gratuito.</p>
      <h2>Seus direitos (LGPD)</h2>
      <p>Você pode corrigir seus dados, baixar uma cópia de todos eles e excluir a conta a qualquer momento na página Minha conta.</p>
    </main>
  );
}
