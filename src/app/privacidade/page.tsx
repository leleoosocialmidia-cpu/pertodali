export const metadata = { title: "Privacidade" };

// shortcut: rascunho técnico, não revisado juridicamente; substituir por texto revisado antes do lançamento público.
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 [&_h2]:mt-6 [&_h2]:font-semibold [&_p]:mt-2">
      <h1 className="text-2xl font-semibold">Política de Privacidade (rascunho)</h1>
      <p className="text-sm text-amber-700 dark:text-amber-400">Versão de testes — texto ainda não revisado juridicamente.</p>
      <h2>Dados coletados</h2>
      <p>Nome, e-mail e senha (armazenada apenas como hash pelo provedor de autenticação), e futuramente favoritos e preferências.</p>
      <h2>Finalidade</h2>
      <p>Permitir login e personalizar a plataforma. Não vendemos dados pessoais.</p>
      <h2>Inteligência artificial</h2>
      <p>O texto dos pedidos ao assistente é enviado ao Google Gemini para ser interpretado. Antes do envio removemos automaticamente e-mails, telefones e CPFs; pedimos que você não inclua outros dados pessoais. No plano gratuito do Gemini, o Google pode usar esse texto para melhorar seus modelos.</p>
      <h2>Seus direitos (LGPD)</h2>
      <p>Você pode solicitar acesso, correção ou exclusão dos seus dados a qualquer momento.</p>
    </main>
  );
}
