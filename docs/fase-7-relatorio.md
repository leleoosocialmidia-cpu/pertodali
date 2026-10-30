# Fase 7 — Usuários (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

Cadastro, login e recuperação de senha já existiam (fase 2). Nesta fase:

- **Perfil e preferências** (`/conta`): nome, raio padrão das buscas (aplicado no /explorar quando a busca não define um), tipos de hospedagem e comodidades preferidos.
- **Favoritos** de hospedagens e atrações (☆ nas páginas), com lista em `/conta/favoritos`.
- **Listas de viagem**: criar lista na hora, adicionar hospedagens/atrações, remover itens, excluir lista (`/conta/listas`).
- **Comparador**: escolher 2 a 4 hospedagens nos favoritos → `/comparar` lado a lado (tipo, local, todos os preços por fonte com condições/situação/data, nota, hóspedes, comodidades — "Não informado" ≠ "não tem", confiabilidade) e **salvar a comparação** (`/conta/comparacoes`).
- **Roteiros salvos**: botão "Salvar roteiro" no `/roteiro`; guarda os parâmetros e uma cópia das paradas do momento (os dados da região podem mudar); `/conta/roteiros` mostra a cópia e abre a versão atualizada.
- **Histórico de pesquisa**: cada busca no /explorar de quem está logado; o banco mantém as 100 mais recentes; botão para apagar tudo (`/conta/historico`).
- **Alertas de preço**: na página da hospedagem, com preço-alvo opcional. Quando uma fonte autorizada registra um **preço novo** (gatilho no histórico de preços), o usuário recebe um **aviso no site** com preço antigo e novo, base, fonte e data da consulta; contador de não lidos no menu da conta. A página deixa claro que **não há monitoramento contínuo** e mostra a data dos dados de cada hospedagem acompanhada.
- **Avaliações dos usuários** (1–5 estrelas + comentário) em hospedagens e atrações; uma por pessoa e lugar, editável; a **nota exibida passa a ser a média dessas avaliações**; publicamente aparece só o primeiro nome do autor.
- **LGPD**: baixar todos os meus dados (JSON) e **excluir a conta** (apaga tudo em cascata; estabelecimentos cadastrados ficam sem dono para moderação).

## 2. Arquivos

Criados: `supabase/migrations/20261030000007_users.sql`, `supabase/tests/users.test.sql`, `src/modules/users/actions.ts`, `src/modules/itinerary/build.ts`, `src/components/user/{ActionForm,PlaceTools,PlaceToolsClient,Reviews}.tsx`, `src/app/conta/{layout,ProfileForms}.tsx`, `src/app/conta/{favoritos,listas,roteiros,comparacoes,alertas,historico}/page.tsx`, `src/app/conta/exportar/route.ts`, `src/app/comparar/{page,SaveComparison}.tsx`, `src/app/roteiro/SaveItinerary.tsx`.
Modificados: `src/app/conta/page.tsx`, `src/app/roteiro/page.tsx`, `src/app/explorar/page.tsx`, `src/app/hospedagem/[slug]/page.tsx`, `src/app/atracao/[slug]/page.tsx`.

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Banco (pgTAP, +13): listas/alertas privados entre usuários; avaliações públicas e uma por pessoa; usuário não cria notificação nem grava histórico de outro; só o primeiro nome do autor é público; nota média por gatilho; preço acima do alvo não avisa, abaixo avisa com "R$ 380,00 para R$ 320,00 por diária", fonte e data | 43/43 |
| Unitários | 64/64 |
| Edge headless — jornada completa: visitante vê convite para entrar; cadastro; preferências (raio 25 km aplicado depois no /explorar); favoritar 2 hospedagens e 1 atração; nova lista; alerta com alvo R$ 300; avaliação 4★ | ok |
| Comparar 2 favoritos e salvar; salvar roteiro e vê-lo na conta | ok |
| Preço registrado pelo sistema cai de R$ 450 para R$ 280 → aviso "Preço mudou…" com contador de não lidos | ok |
| Histórico registra a busca | ok |
| Comentário com `<script>` aparece como texto (escapado), nada executa | ok |
| Exportar dados → JSON com favoritos (3), listas, avaliações, alertas | ok |
| Excluir conta → volta à home; nenhum dado restante no banco; nota da hospedagem recalculada | ok |
| `build`, `lint`, `typecheck` | ok |

## 4. Problemas encontrados e resolvidos

- O texto do aviso saía "R$ 450.00 (diaria)" → formatado "R$ 450,00 por diária".
- A lógica do roteiro foi extraída para `buildItinerary`, usada pela página e pelo "salvar" (sem duplicação).

## 5. Limitações e dependências

| Item | Situação |
|---|---|
| Aviso por **e-mail** | não enviado: depende de conta no Resend + domínio próprio. Hoje o aviso é só no site |
| Preços que disparam alertas | hoje só existem preços do próprio estabelecimento e inclusões administrativas; alertas ganham utilidade quando houver fontes de preço (afiliados/APIs) |
| Moderação de avaliações | publicadas na hora; denúncia/remoção pelo admin entra na fase 8 |
| Compartilhar listas | não implementado (só roteiros são compartilháveis por link) |

## 6. Próximas tarefas (Fase 8 — administração)

Painel protegido (papel `admin`): usuários, hospedagens e atrações, aprovação de cadastros de estabelecimentos, revisão de duplicidades (agrupar/separar), fontes e integrações (ligar/desligar), erros de coleta, pesquisas realizadas, moderação de avaliações, relatórios de uso.
