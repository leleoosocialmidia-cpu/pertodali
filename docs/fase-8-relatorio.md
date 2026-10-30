# Fase 8 — Painel administrativo (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

Painel em `/admin`, visível só para quem tem papel `admin`. Cada página e cada ação conferem o papel no servidor (`requireAdmin`). Quem não é admin recebe 404, e o visitante sem login é mandado para a tela de entrada. O painel grava com a service role (somente no servidor), e **toda ação fica registrada** na tabela `admin_audit`, com quem fez, o quê e quando.

| Página | Função |
|---|---|
| Visão geral | Números de uso, como usuários (total e novos), hospedagens publicadas, cadastros pendentes, atrações, duplicidades a revisar, avaliações, favoritos, roteiros, alertas, pesquisas, coletas, erros e duração média da coleta. Mostra também as últimas 20 ações administrativas |
| Catálogo e cadastros | Filtros por tipo (hospedagens/atrações), situação e nome ou cidade. **Aprovar e publicar**, **rejeitar** ou **despublicar** hospedagens, com os dados e o preço informados pelo proprietário. A lista de atrações serve só para consulta (os dados vêm de fontes abertas, e a correção deve ser feita na fonte) |
| Duplicidades | Fila de pares com semelhança de 60 a 89%, mostrando os motivos (nome, distância, telefone, site). Ações: **agrupar mantendo A ou B** (o outro some das buscas sem ser apagado), **são diferentes** e **desfazer** um agrupamento recente |
| Fontes e coletas | Ligar e desligar fontes; as que dependem de credenciais não podem ser ligadas. Lista áreas com erro de coleta (com **tentar de novo**) e as últimas 50 coletas, com situação, registros, duração e erro |
| Avaliações | As 100 mais recentes. **Remover exige um motivo**, que fica na auditoria junto com a cópia da avaliação; a nota do lugar é recalculada |
| Pesquisas | As 50 buscas mais feitas em 30 dias, em contagem agregada e **sem identificar quem pesquisou** |
| Usuários | Lista paginada (nome, e-mail, data de cadastro, último acesso, e-mail confirmado). Permite **tornar ou deixar de ser admin**; ninguém muda o próprio papel |

O menu do site mostra o link "Admin" só para administradores.

### Como criar o primeiro administrador
O papel não pode ser alterado pelo próprio usuário, por regra do banco. Depois de criar a conta normalmente, rode no SQL Editor do Supabase:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'SEU-EMAIL');
```
Os administradores seguintes podem ser nomeados pelo próprio painel.

## 2. Arquivos

Criados: `supabase/migrations/20261030000008_admin.sql`, `supabase/tests/admin.test.sql`, `src/modules/admin/{guard,actions}.ts`, `src/app/admin/{layout,page,AdminForm}.tsx`, `src/app/admin/{catalogo,duplicidades,fontes,avaliacoes,pesquisas,usuarios}/page.tsx`.

Modificado: `src/components/Header.tsx` (link Admin).

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Banco (pgTAP, 11 novos): usuário comum não executa as funções do painel, não lê nem grava a auditoria; admin lê a auditoria; agrupar só aceita um dos dois do par; agrupar e desfazer funcionam | 54/54 |
| Unitários | 64/64 |
| `build`, `lint`, `typecheck` | ok |
| Edge sem janela, 23 verificações: visitante vai para o login; usuário comum recebe 404 e não vê o link; admin vê o painel; aprovar cadastro pendente; busca por nome; agrupar, desfazer e separar duplicidade; Booking não liga sem credenciais; desligar e religar o OSM; erros de coleta aparecem e "tentar de novo" libera a área; remover avaliação com motivo e nota recalculada; pesquisa agregada; promover e rebaixar outro usuário sem botão para o próprio papel; 10 ações na auditoria | ok |

## 4. Problemas encontrados e resolvidos

- Depois de aprovar um cadastro ou agrupar um par, o item sai da lista na hora e a mensagem de confirmação sai junto. A própria saída do item serve de confirmação, então o teste passou a verificar o banco.
- Os motivos da duplicidade apareciam como JSON cru e agora aparecem como "nome 80% · distância 100%".
- A busca do catálogo foi protegida contra vírgulas e parênteses, que quebravam o filtro do banco.

## 5. Limitações

| Item | Situação |
|---|---|
| Relatórios de desempenho (visitas, tempo de resposta, uso do assistente) | Sem dados: exigem uma ferramenta de análise ou de monitoramento (fase 10) |
| Pesquisas de visitantes | Não são registradas; só as de usuários logados, vindas do histórico |
| Denúncia de avaliação pelo usuário | Não implementada; o admin modera pela lista das recentes |
| Ocultar atrações | Não implementado; os dados vêm de OSM e Wikidata, e a correção deve ser feita na fonte |
| Agrupamento de atrações duplicadas | Só hospedagens têm fila de duplicidade; nas atrações, nomes repetidos próximos já são tratados no roteiro |
| Agrupar mantém favoritos e avaliações no registro escondido | Não são transferidos para o registro mantido; "desfazer" restaura tudo |

## 6. Próximas tarefas (Fase 9 — monetização)

- Links de afiliado (Booking quando houver o ID; Decolar/Awin quando houver CNPJ) e rastreamento de cliques.
- Destaques patrocinados sempre separados e marcados, sem mudar a ordenação por menor preço.
- Planos para proprietários e espaço para anúncios.
- Tudo isso fica no painel administrativo.
