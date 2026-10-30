# Fase 9 — Monetização (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

A estrutura de monetização está pronta, mas **nada é cobrado**: a decisão é manter 100% gratuito até o fim oficial da fase de testes. Nenhum programa de afiliados foi simulado. O link de parceiro só aparece quando o admin cadastra o formato real recebido do programa.

- **Saída rastreada (`/ir`):** links de preço, de parceiros e de destaques passam por essa rota.
  - O destino vem sempre do banco, nunca da URL, então não existe redirecionamento aberto.
  - Cada clique grava só o tipo, o destino e a hora. Não guarda usuário, IP nem navegador.
  - Não contam como clique: acessos de robôs e cliques repetidos da mesma origem no mesmo link dentro de 1 minuto.
- **Links de afiliados:**
  - O admin cola o modelo de link do programa, só https, com os campos `{busca}`, `{nome}` e `{cidade}`.
  - Só depois disso a fonte pode ser ligada.
  - A página da hospedagem mostra "Consultar em parceiros" com o aviso "o PertoDali pode receber comissão, sem custo extra para você; preço não consultado por nós".
  - Apagar o modelo desliga o afiliado.
- **Destaques patrocinados:**
  - O admin escolhe o lugar, a duração, o valor (R$ 0 na fase de testes) e uma anotação interna.
  - No Explorar aparecem até 2 destaques em vigor dentro do raio, num bloco "Patrocinado · fora da ordem dos resultados", **separado da lista**.
  - A ordenação e o menor preço não mudam.
  - Só entram hospedagens publicadas. Destaques vencidos ou encerrados somem e o link deles deixa de funcionar.
- **Painel → Monetização:** modelos de afiliados, criação e encerramento de destaques e cliques dos últimos 30 dias por tipo e fonte. Todas as ações ficam na auditoria.
- **Página `/para-estabelecimentos`:**
  - Explica que o cadastro é gratuito e como funcionam os destaques, que nunca mudam a ordem.
  - Diz que planos pagos só serão anunciados antes de qualquer cobrança.
  - Tem link na página inicial.
- **Política de privacidade:** ganhou uma seção sobre links de parceiros, patrocínio e a contagem de cliques sem dados pessoais. A lista de dados coletados foi atualizada.

## 2. Arquivos

Criados:
- `supabase/migrations/20261030000009_monetization.sql`
- `supabase/tests/monetization.test.sql`
- `src/modules/monetization/links.ts` (com teste)
- `src/app/ir/route.ts`
- `src/components/Sponsored.tsx`
- `src/app/admin/monetizacao/{page,Forms}.tsx`
- `src/app/para-estabelecimentos/page.tsx`

Modificados:
- `src/app/hospedagem/[slug]/page.tsx`
- `src/app/explorar/page.tsx`
- `src/app/privacidade/page.tsx`
- `src/app/page.tsx`
- `src/modules/admin/actions.ts`
- `src/app/admin/layout.tsx`

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Banco (pgTAP), 9 testes novos | 63/63 |
| Unitários, 5 novos: montagem do link com codificação; um nome como "@evil.com/x" não troca o domínio; só https; detecção de robôs | 69/69 |
| `build`, `lint`, `typecheck` | ok |
| Edge sem janela (21 verificações) | ok |

O que os testes de banco cobrem:
- Só aparece o patrocínio em vigor, publicado e dentro do raio.
- O público não vê as anotações internas, não lê nem grava cliques, não lê o modelo de link nem o relatório.
- O modelo de link exige https.

O que o teste no Edge cobre:
- **Afiliado:** não liga sem modelo; modelo sem https é recusado; com modelo salvo, liga.
- **Destaque:** o bloco "Patrocinado" aparece separado e a lista continua por distância; o clique leva à página e é contado.
- **Página da hospedagem:** mostra o aviso de comissão.
- **Rota `/ir`:**
  - O link de afiliado é montado certo.
  - A oferta redireciona ao site.
  - Clique repetido redireciona, mas conta só uma vez; robô redireciona e não conta.
  - Alvo inexistente dá 404 e URL externa dá 400.
- **Encerramento:** o destaque some do Explorar e o link dele para de funcionar.
- **Página para estabelecimentos:** abre normalmente.

## 4. Problemas encontrados e resolvidos

- A busca por raio dos patrocinados falhava para visitantes por falta de permissão na coluna `active`. A permissão foi concedida; ela não expõe nada sensível.

## 5. Pendências que dependem de você

| Item | O que falta |
|---|---|
| Booking.com (afiliado) | Ser aprovado no programa de afiliados e colar em Monetização o formato de link que ele fornecer |
| Decolar/Awin | CNPJ |
| Anúncios (AdSense ou similar) | Domínio próprio publicado e aprovação da rede de anúncios; não implementado |
| Cobrança de planos e destaques | Fica fora enquanto o projeto for 100% gratuito. Com CNPJ, a escolha de um meio de pagamento (Stripe, Mercado Pago, Asaas…) entra numa fase futura |
| Comissões e reservas confirmadas | Só aparecem no painel de cada programa; o PertoDali conta apenas os cliques |

## 6. Limitações

- O limite de clique repetido é guardado em memória, por servidor (a mesma limitação já registrada antes). Com várias instâncias, o mesmo clique pode contar uma vez por instância.
- Impressões (quantas vezes o destaque foi visto) não são contadas.

## 7. Próximas tarefas (Fase 10 — testes finais e publicação)

- Criar o projeto no Supabase em nuvem e aplicar as migrations.
- Publicar o site (Vercel Hobby não permite uso comercial; avaliar Cloudflare ou outra opção).
- Configurar o domínio, o Resend e o agendamento de coletas.
- Revisar a retenção de dados, monitoramento e erros, e escrever a documentação de manutenção.
